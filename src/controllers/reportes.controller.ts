import { Request, Response } from "express";
import { ERROR_CODES } from "../errors/error-codes";
import { sendError } from "../errors/error-response";
import { prisma } from "../prisma";
import { AuthRequest } from "../middlewares/auth";

// ✅ Resumen general de pagos (ingresos esperados vs cobrados)
export const getResumenGeneral = async (req: Request, res: Response) => {
  try {
    const totalEsperado = await prisma.pagos.aggregate({
      _sum: { monto_esperado: true },
    });

    const totalPagado = await prisma.pagos.aggregate({
      _sum: { monto_pagado: true },
    });

    const esperado = totalEsperado._sum.monto_esperado?.toNumber() || 0;
    const pagado = totalPagado._sum.monto_pagado?.toNumber() || 0;

    res.json({
      total_esperado: esperado,
      total_pagado: pagado,
      pendiente: esperado - pagado,
    });
  } catch (error) {
    console.error("[getResumenGeneral] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al generar resumen general",
    });
  }
};

// ✅ Reporte de pagos por mes y año
export const getPagosPorPeriodo = async (req: Request, res: Response) => {
  try {
    const { year, month } = req.query;
    const { user } = req as AuthRequest;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    if (!year || !month) {
      return sendError(req, res, {
        status: 400,
        code: ERROR_CODES.VALIDATION_FAILED,
        message: "Debe proporcionar year y month",
      });
    }

    const pagosScope =
      user.rol === "propietario"
        ? { contratos: { departamentos: { propietario_id: BigInt(user.propietarioId || user.userId) } } }
        : user.rol === "inquilino"
        ? { contratos: { inquilinos: { usuario_id: BigInt(user.userId) } } }
        : {};

    const inicio = new Date(Number(year), Number(month) - 1, 1);
    const fin = new Date(Number(year), Number(month), 1);

    const pagos = await prisma.pagos.findMany({
      where: {
        ...pagosScope,
        periodo: { gte: inicio, lt: fin },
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
      orderBy: { periodo: "asc" },
    });

    const pagosConvertidos = pagos.map((p) => ({
      ...p,
      monto_esperado: p.monto_esperado.toNumber(),
      monto_pagado: p.monto_pagado.toNumber(),
      contrato: p.contratos ? {
        inquilino: p.contratos.inquilinos,
        departamento: p.contratos.departamentos,
      } : null,
      estado: p.estados_pago,
      contratos: undefined,
      estados_pago: undefined,
    }));

    res.json(pagosConvertidos);
  } catch (error) {
    console.error("[getPagosPorPeriodo] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener pagos por periodo",
    });
  }
};

// ✅ Pagos atrasados
export const getPagosAtrasados = async (req: Request, res: Response) => {
  try {
    const { user } = req as AuthRequest;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    const hoy = new Date();
    const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);

    const pagosScope =
      user.rol === "propietario"
        ? { contratos: { departamentos: { propietario_id: BigInt(user.propietarioId || user.userId) } } }
        : user.rol === "inquilino"
        ? { contratos: { inquilinos: { usuario_id: BigInt(user.userId) } } }
        : {};

    const estadoPagado = await prisma.estados_pago.findFirst({
      where: { nombre: "pagado" },
    });
    const pagadoId = estadoPagado?.id;

    const atrasados = await prisma.pagos.findMany({
      where: {
        ...pagosScope,
        ...(pagadoId !== undefined ? { estado_id: { not: pagadoId } } : {}),
        periodo: { lt: inicioMes },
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
      orderBy: { periodo: "asc" },
    });

    const atrasadosConvertidos = atrasados.map((p) => ({
      ...p,
      monto_esperado: p.monto_esperado.toNumber(),
      monto_pagado: p.monto_pagado.toNumber(),
      contrato: p.contratos ? {
        inquilino: p.contratos.inquilinos,
        departamento: p.contratos.departamentos,
      } : null,
      estado: p.estados_pago,
      contratos: undefined,
      estados_pago: undefined,
    }));

    res.json(atrasadosConvertidos);
  } catch (error) {
    console.error("[getPagosAtrasados] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener pagos atrasados",
    });
  }
};

// ✅ Dashboard — métricas operativas del período actual
export const getDashboard = async (req: Request, res: Response) => {
  try {
    const { user } = req as AuthRequest;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    const hoy = new Date();
    const en30dias = new Date(hoy);
    en30dias.setDate(hoy.getDate() + 30);
    const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1);

    // ── Scopes por rol ──────────────────────────────────────
    const contratosScope =
      user.rol === "propietario"
        ? { departamentos: { propietario_id: BigInt(user.propietarioId || user.userId) } }
        : user.rol === "inquilino"
        ? { inquilinos: { usuario_id: BigInt(user.userId) } }
        : {};

    const pagosScope =
      user.rol === "propietario"
        ? { contratos: { departamentos: { propietario_id: BigInt(user.propietarioId || user.userId) } } }
        : user.rol === "inquilino"
        ? { contratos: { inquilinos: { usuario_id: BigInt(user.userId) } } }
        : {};

    // ── Estado "pagado" dinámico (evita hardcodear ID) ──────
    const estadoPagado = await prisma.estados_pago.findFirst({
      where: { nombre: "pagado" },
    });
    const pagadoId = estadoPagado?.id;

    // ── KPIs ────────────────────────────────────────────────
    // Get estado_id for "activo"
    const estadoActivo = await prisma.estados_contrato.findFirst({
      where: { nombre: "activo" },
    });
    const activoId = estadoActivo?.id;

    const contratosActivos = await prisma.contratos.count({
      where: { estado_id: activoId, ...contratosScope },
    });

    const contratosPorVencer = await prisma.contratos.count({
      where: {
        estado_id: activoId,
        fecha_fin: { gte: hoy, lte: en30dias },
        ...contratosScope,
      },
    });

    const pagosAtrasadosCount = await prisma.pagos.count({
      where: {
        ...pagosScope,
        ...(pagadoId !== undefined ? { estado_id: { not: pagadoId } } : {}),
        periodo: { lt: inicioMes },
      },
    });

    const pagosPendientesMes = await prisma.pagos.count({
      where: {
        ...pagosScope,
        ...(pagadoId !== undefined ? { estado_id: { not: pagadoId } } : {}),
        periodo: { gte: inicioMes, lt: finMes },
      },
    });

    const resumenMes = await prisma.pagos.aggregate({
      _sum: { monto_pagado: true, monto_esperado: true },
      where: { ...pagosScope, periodo: { gte: inicioMes, lt: finMes } },
    });

    // ── Alertas: contratos próximos a vencer ────────────────
    const alertasContratos = await prisma.contratos.findMany({
      where: {
        estado_id: activoId,
        fecha_fin: { gte: hoy, lte: en30dias },
        ...contratosScope,
      },
      include: { inquilinos: true, departamentos: true },
      take: 5,
    });

    // ── Alertas: pagos con atraso ───────────────────────────
    const alertasPagos = await prisma.pagos.findMany({
      where: {
        ...pagosScope,
        ...(pagadoId !== undefined ? { estado_id: { not: pagadoId } } : {}),
        periodo: { lt: inicioMes },
      },
      include: {
        contratos: { include: { inquilinos: true, departamentos: true } },
        estados_pago: true,
      },
      orderBy: { periodo: "asc" },
      take: 5,
    });

    res.json({
      contratos_activos: contratosActivos,
      contratos_por_vencer: contratosPorVencer,
      pagos_pendientes_mes: pagosPendientesMes,
      pagos_atrasados: pagosAtrasadosCount,
      ingreso_mes_actual: resumenMes._sum.monto_pagado?.toNumber() ?? 0,
      esperado_mes_actual: resumenMes._sum.monto_esperado?.toNumber() ?? 0,
      alertas: {
        contratos_por_vencer: alertasContratos.map((c) => ({
          id: String(c.id),
          departamento: c.departamentos?.nombre ?? "",
          inquilino: c.inquilinos
            ? `${c.inquilinos.nombre} ${c.inquilinos.apellido}`
            : "",
          fecha_fin: c.fecha_fin,
        })),
        pagos_atrasados: alertasPagos.map((p) => ({
          id: String(p.id),
          periodo: p.periodo,
          monto_esperado: p.monto_esperado.toNumber(),
          monto_pagado: p.monto_pagado.toNumber(),
          departamento: p.contratos?.departamentos?.nombre ?? "",
          inquilino: p.contratos?.inquilinos
            ? `${p.contratos.inquilinos.nombre} ${p.contratos.inquilinos.apellido}`
            : "",
          estado: p.estados_pago?.nombre ?? "",
        })),
      },
    });
  } catch (error) {
    console.error("[getDashboard] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener dashboard",
    });
  }
};

// ✅ Evolución mensual — esperado vs pagado (últimos N meses)
export const getEvolucion = async (req: Request, res: Response) => {
  try {
    const { user } = req as AuthRequest;
    if (!user) {
      return sendError(req, res, {
        status: 401,
        code: ERROR_CODES.AUTH_NO_TOKEN,
      });
    }

    const meses = Math.min(Number(req.query.meses) || 6, 12);

    const pagosScope =
      user.rol === "propietario"
        ? { contratos: { departamentos: { propietario_id: BigInt(user.propietarioId || user.userId) } } }
        : user.rol === "inquilino"
        ? { contratos: { inquilinos: { usuario_id: BigInt(user.userId) } } }
        : {};

    const hoy = new Date();
    const resultado = [];

    for (let i = meses - 1; i >= 0; i--) {
      const inicio = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
      const fin = new Date(hoy.getFullYear(), hoy.getMonth() - i + 1, 1);

      const agg = await prisma.pagos.aggregate({
        _sum: { monto_esperado: true, monto_pagado: true },
        where: { ...pagosScope, periodo: { gte: inicio, lt: fin } },
      });

      resultado.push({
        year: inicio.getFullYear(),
        month: inicio.getMonth() + 1,
        label: inicio.toLocaleString("es-AR", { month: "short" }),
        esperado: agg._sum.monto_esperado?.toNumber() ?? 0,
        pagado: agg._sum.monto_pagado?.toNumber() ?? 0,
      });
    }

    res.json(resultado);
  } catch (error) {
    console.error("[getEvolucion] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener evolución",
    });
  }
};

// ✅ Contratos activos
export const getContratosActivos = async (req: Request, res: Response) => {
  try {
    // Get estado_id for "activo"
    const estadoActivo = await prisma.estados_contrato.findFirst({
      where: { nombre: "activo" },
    });

    const contratos = await prisma.contratos.findMany({
      where: { estado_id: estadoActivo?.id },
      include: {
        inquilinos: true,
        departamentos: true,
      },
    });
    res.json(contratos);
  } catch (error) {
    console.error("[getContratosActivos] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener contratos activos",
    });
  }
};