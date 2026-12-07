import { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { fromZonedTime } from "date-fns-tz";
import { ERROR_CODES } from "../errors/error-codes";
import { sendError } from "../errors/error-response";
import { prisma } from "../prisma";
import { fileTypeFromFile } from "file-type";
import { storageConfig } from "../config/storage";
import { deleteFromSupabaseByPublicUrl, uploadImageToSupabase } from "../services/supabaseStorage.service";
import { AuthRequest } from "../middlewares/auth";
import { requireAuthUser } from "../auth/require-auth-user";
import { contratosScopeFromUser, pagosScopeWhere } from "../policies/pagos.policy";

type MulterRequest = Request & { file?: Express.Multer.File; files?: { [fieldname: string]: Express.Multer.File[] } };

/**
 * Serializar un pago para enviar al frontend con fechas correctas en zona Perú
 * Convierte @db.Date (que se serializa como UTC midnight) al UTC correcto para Lima
 * "2026-10-01T00:00:00Z" → "2026-10-01T05:00:00Z" (Oct 1 00:00 Lima = Oct 1 05:00 UTC)
 */
const serializePago = (pago: any, req: Request) => {
  if (!pago) return pago;
  
  const serialized = { ...pago };
  
  // Construir URLs de archivos (Supabase o local)
  serialized.comprobante_url = buildFileUrl(pago.comprobante_pago, req);
  serialized.recibo_url = buildFileUrl(pago.recibo_pago, req);
  
  // Ajustar período: agregar 5 horas UTC (offset de Lima)
  if (serialized.periodo) {
    const periodoDate = new Date(serialized.periodo);
    periodoDate.setHours(periodoDate.getHours() + 5);
    serialized.periodo = periodoDate;
  }
  
  // Ajustar fecha_pago si existe
  if (serialized.fecha_pago) {
    const fechaDate = new Date(serialized.fecha_pago);
    fechaDate.setHours(fechaDate.getHours() + 5);
    serialized.fecha_pago = fechaDate;
  }
  
  return serialized;
};

const serializePagos = (pagos: any[], req: Request) => pagos.map(p => serializePago(p, req));

/**
 * Construir URL de archivo detectando automáticamente si es Supabase o local
 * - Supabase: comienza con 'http' → devolver como está
 * - Local: ruta relativa → prefijarse con backend host
 */
function buildFileUrl(filePath: string | null, req: Request): string | null {
  if (!filePath) return null;
  
  const normalizedPath = String(filePath).replace(/\\\\/g, '/');
  
  // Si ya es URL absoluta (Supabase), devolver como está
  if (normalizedPath.startsWith('http://') || normalizedPath.startsWith('https://')) {
    return normalizedPath;
  }
  
  // Si es ruta relativa (local storage), prefijarse con backend host
  return `${req.protocol}://${req.get("host") || `localhost:${process.env.PORT || 4000}`}/${normalizedPath}`;
}

// ✅ Obtener todos los pagos
export const getPagos = async (req: Request, res: Response) => {
  try {
    const user = requireAuthUser(req, res);
    if (!user) return;

    const where: any = pagosScopeWhere(user);

    const pagos = await prisma.pagos.findMany({
      where,
      include: {
        contratos: {
          include: {
            inquilinos: true,       // 🔹 Agrega datos del inquilino
            departamentos: true,    // 🔹 Agrega datos del departamento
          },
        },
        estados_pago: true,
        tipos_pago: true,
      },
      orderBy: { id: "asc" }, // opcional, para mantener orden
    });
    
    const serialized = serializePagos(pagos, req);
    res.json(serialized);
  } catch (error) {
    console.error("[getPagos] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener pagos",
    });
  }
};

// ✅ Obtener pago por ID
export const getPagoById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const user = requireAuthUser(req, res);
    if (!user) return;

    const where: any = { id: BigInt(id) };
    Object.assign(where, pagosScopeWhere(user));

    const pago = await prisma.pagos.findUnique({
      // findUnique can't include relational filters, so we use findFirst with relational scope below
      where: { id: BigInt(id) },
      include: {
        contratos: true,
        estados_pago: true,
        tipos_pago: true,
      },
    });

    // If not admin, enforce scope with a second query using findFirst (supports relational filters)
    if (pago && user.rol !== "admin") {
      const scoped = await prisma.pagos.findFirst({
        where,
        select: { id: true },
      });
      if (!scoped) {
        return sendError(req, res, {
          status: 404,
          code: ERROR_CODES.RESOURCE_NOT_FOUND,
          message: "Pago no encontrado",
        });
      }
    }

    if (!pago) {
      return sendError(req, res, {
        status: 404,
        code: ERROR_CODES.RESOURCE_NOT_FOUND,
        message: "Pago no encontrado",
      });
    }
    res.json(serializePago(pago, req));
  } catch (error) {
    console.error("[getPagoById] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener pago",
    });
  }
};

// ✅ Crear pago
export const createPago = async (req: Request, res: Response) => {
  try {
    const { contrato_id, periodo, fecha_pago, monto_esperado, monto_pagado, metodo, estado_id, notas, tipo_pago_id } = req.body;

    // Manejo de archivos (multer guarda en req.files para upload.fields)
    const files = (req as MulterRequest).files;
  const comprobanteFile = files?.comprobante?.[0];
  const reciboFile = files?.recibo?.[0];

    let comprobantePath: string | null = null;
    let reciboPath: string | null = null;

    if (comprobanteFile) {
      // Validación estricta: comprobar magic bytes con file-type
      const tipo = await fileTypeFromFile(comprobanteFile.path).catch(() => null);
      if (!tipo || !tipo.mime.startsWith("image/")) {
        try { fs.unlinkSync(comprobanteFile.path); } catch (e) { /* ignore */ }
        return sendError(req, res, {
          status: 400,
          code: ERROR_CODES.VALIDATION_FAILED,
          message: "Sólo se permiten archivos de imagen como comprobante",
        });
      }

      if (storageConfig.provider === "supabase") {
        const uploaded = await uploadImageToSupabase({
          filePath: comprobanteFile.path,
          folder: "comprobantes",
          originalName: comprobanteFile.originalname,
        });
        try { fs.unlinkSync(comprobanteFile.path); } catch (e) { /* ignore */ }
        comprobantePath = uploaded.publicUrl;
      } else {
        comprobantePath = path.join("uploads", "comprobantes", comprobanteFile.filename);
      }
    }

    if (reciboFile) {
      const tipoRec = await fileTypeFromFile(reciboFile.path).catch(() => null);
      if (!tipoRec || !tipoRec.mime.startsWith("image/")) {
        try { fs.unlinkSync(reciboFile.path); } catch (e) { /* ignore */ }
        return sendError(req, res, {
          status: 400,
          code: ERROR_CODES.VALIDATION_FAILED,
          message: "Sólo se permiten archivos de imagen como recibo",
        });
      }

      if (storageConfig.provider === "supabase") {
        const uploaded = await uploadImageToSupabase({
          filePath: reciboFile.path,
          folder: "recibos",
          originalName: reciboFile.originalname,
        });
        try { fs.unlinkSync(reciboFile.path); } catch (e) { /* ignore */ }
        reciboPath = uploaded.publicUrl;
      } else {
        reciboPath = path.join("uploads", "recibos", reciboFile.filename);
      }
    }

    // Parsear período (formato YYYY-MM-DD) en zona local Lima
    let periodUTC: Date;
    try {
      const [periodYear, periodMonth, periodDay] = periodo.split("-").map(Number);
      const periodLocalDate = new Date(periodYear, periodMonth - 1, periodDay);
      periodUTC = fromZonedTime(periodLocalDate, 'America/Lima');
    } catch (e) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: "Formato de período inválido (esperado: YYYY-MM-DD)",
      });
    }

    // Parsear fecha_pago (formato YYYY-MM-DD) en zona local Lima si existe
    let fechaUTC: Date | null = null;
    if (fecha_pago) {
      try {
        const [fYear, fMonth, fDay] = fecha_pago.split("-").map(Number);
        const fLocalDate = new Date(fYear, fMonth - 1, fDay);
        fechaUTC = fromZonedTime(fLocalDate, 'America/Lima');
      } catch (e) {
        return sendError(req, res, {
          status: 400,
          code: ERROR_CODES.VALIDATION_FAILED,
          message: "Formato de fecha_pago inválido (esperado: YYYY-MM-DD)",
        });
      }
    }

    const nuevo = await prisma.pagos.create({
      data: {
        contrato_id: BigInt(contrato_id),
        periodo: periodUTC,
        fecha_pago: fechaUTC,
        monto_esperado,
        monto_pagado: monto_pagado || 0,
        metodo,
        estado_id:Number(estado_id),
        notas,
        tipo_pago_id:Number(tipo_pago_id),
        comprobante_pago: comprobantePath,
        recibo_pago: reciboPath,
      },
      include: {
        estados_pago: true,
        tipos_pago: true,
      },
    });

    res.status(201).json(serializePago(nuevo, req));
  } catch (error: any) {
    console.error("❌ Error en createPago:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al crear pago",
      details: error.message,
    });
  }
};

// ✅ Actualizar pago
export const updatePago = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { monto_pagado,periodo,fecha_pago, metodo, estado_id, notas, tipo_pago_id } = req.body;

  // Manejo de archivos (puede venir comprobante y/o recibo en req.files)
  const files = (req as MulterRequest).files;
  const comprobanteFile = files?.comprobante?.[0];
  const reciboFile = files?.recibo?.[0];

  // traer pago actual para poder borrar comprobante/recibo anterior si aplica
  const pagoActual = await prisma.pagos.findUnique({ where: { id: BigInt(id) } });
    if (!pagoActual) {
      return sendError(req, res, {
        status: 404,
        code: ERROR_CODES.RESOURCE_NOT_FOUND,
        message: "Pago no encontrado",
      });
    }
    let comprobantePath = pagoActual.comprobante_pago || null;
  let reciboPath = pagoActual.recibo_pago || null;

    if (comprobanteFile) {
      // Validación estricta: comprobar magic bytes con file-type
      const tipo = await fileTypeFromFile(comprobanteFile.path).catch(() => null);
      if (!tipo || !tipo.mime.startsWith("image/")) {
        try { fs.unlinkSync(comprobanteFile.path); } catch (e) { /* ignore */ }
        return sendError(req, res, {
          status: 400,
          code: ERROR_CODES.VALIDATION_FAILED,
          message: "Sólo se permiten archivos de imagen como comprobante",
        });
      }

      // borrar anterior si existe
      if (pagoActual.comprobante_pago) {
        if (storageConfig.provider === "supabase") {
          await deleteFromSupabaseByPublicUrl(String(pagoActual.comprobante_pago));
        } else {
          const absoluteOld = path.join(process.cwd(), String(pagoActual.comprobante_pago));
          try { if (fs.existsSync(absoluteOld)) fs.unlinkSync(absoluteOld); } catch (e) { /* ignore */ }
        }
      }

      if (storageConfig.provider === "supabase") {
        const uploaded = await uploadImageToSupabase({
          filePath: comprobanteFile.path,
          folder: "comprobantes",
          originalName: comprobanteFile.originalname,
          mimeType: tipo.mime,
        });
        try { fs.unlinkSync(comprobanteFile.path); } catch (e) { /* ignore */ }
        comprobantePath = uploaded.publicUrl;
      } else {
        comprobantePath = path.join("uploads", "comprobantes", comprobanteFile.filename);
      }
    }

    if (reciboFile) {
      const tipoRec = await fileTypeFromFile(reciboFile.path).catch(() => null);
      if (!tipoRec || !tipoRec.mime.startsWith("image/")) {
        try { fs.unlinkSync(reciboFile.path); } catch (e) { /* ignore */ }
        return sendError(req, res, {
          status: 400,
          code: ERROR_CODES.VALIDATION_FAILED,
          message: "Sólo se permiten archivos de imagen como recibo",
        });
      }

      if (pagoActual.recibo_pago) {
        if (storageConfig.provider === "supabase") {
          await deleteFromSupabaseByPublicUrl(String(pagoActual.recibo_pago));
        } else {
          const absoluteOldRecibo = path.join(process.cwd(), String(pagoActual.recibo_pago));
          try { if (fs.existsSync(absoluteOldRecibo)) fs.unlinkSync(absoluteOldRecibo); } catch (e) { /* ignore */ }
        }
      }

      if (storageConfig.provider === "supabase") {
        const uploaded = await uploadImageToSupabase({
          filePath: reciboFile.path,
          folder: "recibos",
          originalName: reciboFile.originalname,
          mimeType: tipoRec.mime,
        });
        try { fs.unlinkSync(reciboFile.path); } catch (e) { /* ignore */ }
        reciboPath = uploaded.publicUrl;
      } else {
        reciboPath = path.join("uploads", "recibos", reciboFile.filename);
      }
    }

    // Parsear período (formato YYYY-MM-DD) en zona local Lima
    let periodUTC: Date;
    try {
      if (!periodo || !/^\d{4}-\d{2}-\d{2}$/.test(periodo)) {
        throw new Error(`Formato inválido: recibido '${periodo}'`);
      }
      const [periodYear, periodMonth, periodDay] = periodo.split("-").map(Number);
      if (isNaN(periodYear) || isNaN(periodMonth) || isNaN(periodDay)) {
        throw new Error("Conversión a números falló");
      }
      const periodLocalDate = new Date(periodYear, periodMonth - 1, periodDay);
      periodUTC = fromZonedTime(periodLocalDate, 'America/Lima');
    } catch (e) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: "Formato de período inválido (esperado: YYYY-MM-DD)",
        details: (e as Error).message,
      });
    }

    // Parsear fecha_pago (formato YYYY-MM-DD) en zona local Lima si existe
    let fechaUTC: Date | null = null;
    if (fecha_pago) {
      try {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha_pago)) {
          throw new Error(`Formato inválido: recibido '${fecha_pago}'`);
        }
        const [fYear, fMonth, fDay] = fecha_pago.split("-").map(Number);
        if (isNaN(fYear) || isNaN(fMonth) || isNaN(fDay)) {
          throw new Error("Conversión a números falló");
        }
        const fLocalDate = new Date(fYear, fMonth - 1, fDay);
        fechaUTC = fromZonedTime(fLocalDate, 'America/Lima');
      } catch (e) {
        return sendError(req, res, {
          status: 400,
          code: ERROR_CODES.VALIDATION_FAILED,
          message: "Formato de fecha_pago inválido (esperado: YYYY-MM-DD)",
          details: (e as Error).message,
        });
      }
    }

    const actualizado = await prisma.pagos.update({
      where: { id: BigInt(id) },
      data: {
        monto_pagado,
        metodo,
        estado_id: Number(estado_id),
        tipo_pago_id: Number(tipo_pago_id),
        notas,
        periodo: periodUTC,
        fecha_pago: fechaUTC,
        comprobante_pago: comprobantePath,
        recibo_pago: reciboPath,
        actualizado_en: new Date(),
      },
      include: {
        estados_pago: true,
        tipos_pago: true,
      },
    });

    res.json(serializePago(actualizado, req));
  } catch (error: any) {
    console.error("❌ Error en updatePago:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al actualizar pago",
      details: error.message,
    });
  }
};

// ✅ Eliminar pago
export const deletePago = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await prisma.pagos.delete({
      where: { id: BigInt(id) },
    });
    res.json({ message: "Pago eliminado correctamente" });
  } catch (error) {
    console.error("[deletePago] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al eliminar pago",
    });
  }
};

// ✅ Reporte: pagos por contrato
export const getPagosByContrato = async (req: Request, res: Response) => {
  try {
    const { contratoId } = req.params;
    const user = requireAuthUser(req, res);
    if (!user) return;

    const where: any = { contrato_id: BigInt(contratoId) };
    Object.assign(where, pagosScopeWhere(user));

    const pagos = await prisma.pagos.findMany({
      where,
      orderBy: { periodo: "desc" },
      include: {
        estados_pago: true,
        tipos_pago: true,
      },
    });
    res.json(serializePagos(pagos, req));
  } catch (error) {
    console.error("[getPagosByContrato] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener pagos por contrato",
    });
  }
};

// ✅ Reporte: deudas activas (pagos pendientes o atrasados)
export const getDeudas = async (_req: Request, res: Response) => {
  try {
    const req = _req as AuthRequest;
    const user = requireAuthUser(req, res);
    if (!user) return;

    const scope: any = pagosScopeWhere(user);

    const deudas = await prisma.pagos.findMany({
      where: {
        ...scope,
        estados_pago: {
          nombre: { in: ["pendiente", "atrasado"] },
        },
      },
      include: {
        contratos: {
          include: {
            inquilinos: true,
            departamentos: true,
          },
        },
        estados_pago: true,
        tipos_pago: true,
      },
    });
    res.json(serializePagos(deudas, req));
  } catch (error) {
    console.error("[getDeudas] error:", error);
    return sendError(_req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener deudas activas",
    });
  }
};

// ✅ Reporte: resumen mensual (monto esperado vs pagado)
export const getResumenMensual = async (req: Request, res: Response) => {
  try {
    const { year, month } = req.query;
    const user = requireAuthUser(req, res);
    if (!user) return;

    const scope: any = pagosScopeWhere(user);

    const pagos = await prisma.pagos.findMany({
      where: {
        ...scope,
        periodo: {
          gte: new Date(`${year}-${month}-01`),
          lt: new Date(`${year}-${Number(month) + 1}-01`),
        },
      },
    });

    const totalEsperado = pagos.reduce((acc, p) => acc + Number(p.monto_esperado), 0);
    const totalPagado = pagos.reduce((acc, p) => acc + Number(p.monto_pagado), 0);

    res.json({
      year,
      month,
      totalEsperado,
      totalPagado,
      diferencia: totalEsperado - totalPagado,
    });
  } catch (error) {
    console.error("[getResumenMensual] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al generar resumen mensual",
    });
  }
};

// ✅ Pagos agrupados por contrato
export const getPagosAgrupadosPorContrato = async (req: Request, res: Response) => {
  try {
    const user = requireAuthUser(req, res);
    if (!user) return;

    const where: any = contratosScopeFromUser(user);

    const contratos = await prisma.contratos.findMany({
      where,
      include: {
        inquilinos: true,
        departamentos: true,
        estados_contrato: true,
        pagos: {
          include: {
            estados_pago: true,
            tipos_pago: true,
          },
          orderBy: { periodo: "asc" },
        },
      },
      orderBy: { id: "asc" },
    });

    // 🔹 Transformar estructura para frontend
    const resultado = contratos.map((c) => ({
      contrato_id: c.id,
      nombre: c.departamentos?.nombre || "Sin departamento",
      inquilino: c.inquilinos
        ? `${c.inquilinos.nombre}`
        : "Sin inquilino",
      estado_contrato: c.estados_contrato ? { nombre: c.estados_contrato.nombre } : null,
      pagos: c.pagos.map((p) => {
        // Serializar periodo y fecha_pago como se hace en serializePago
        const serializedPago: any = {
          id: p.id,
          periodo: p.periodo,
          fecha_pago: p.fecha_pago,
          monto_esperado: Number(p.monto_esperado),
          monto_pagado: Number(p.monto_pagado),
          estado: p.estados_pago ? { id: p.estados_pago.id, nombre: p.estados_pago.nombre } : null,
          tipo_pago: p.tipos_pago ? { id: p.tipos_pago.id, nombre: p.tipos_pago.nombre } : null,
          comprobante_pago: p.comprobante_pago ? String(p.comprobante_pago).replace(/\\\\/g, '/') : null,
          comprobante_url: buildFileUrl(p.comprobante_pago, req) || undefined,
          recibo_pago: p.recibo_pago ? String(p.recibo_pago).replace(/\\\\/g, '/') : null,
          recibo_url: buildFileUrl(p.recibo_pago, req) || undefined,
          notas: p.notas,
        };
        
        // Aplicar serialización de timezone
        if (serializedPago.periodo) {
          const periodoDate = new Date(serializedPago.periodo);
          periodoDate.setHours(periodoDate.getHours() + 5);
          serializedPago.periodo = periodoDate;
        }
        if (serializedPago.fecha_pago) {
          const fechaDate = new Date(serializedPago.fecha_pago);
          fechaDate.setHours(fechaDate.getHours() + 5);
          serializedPago.fecha_pago = fechaDate;
        }
        
        return serializedPago;
      }),
    }));

    res.json(resultado);
  } catch (error) {
    console.error("❌ Error en getPagosAgrupadosPorContrato:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener pagos agrupados por contrato",
    });
  }
};
