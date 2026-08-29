import { Request, Response } from "express";
import { ERROR_CODES } from "../errors/error-codes";
import { sendError } from "../errors/error-response";
import { prisma } from "../prisma";

// ✅ Obtener todos los tipos de pago
export const getTiposPago = async (req: Request, res: Response) => {
  try {
    const tipos = await prisma.tipos_pago.findMany({
      orderBy: { id: "asc" },
    });
    res.json(tipos);
  } catch (error) {
    console.error("[getTiposPago] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener tipos de pago",
    });
  }
};

// ✅ Obtener un tipo de pago por ID
export const getTipoPagoById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const tipo = await prisma.tipos_pago.findUnique({
      where: { id: Number(id) },
    });

    if (!tipo) {
      return sendError(req, res, {
        status: 404,
        code: ERROR_CODES.RESOURCE_NOT_FOUND,
        message: "Tipo de pago no encontrado",
      });
    }

    res.json(tipo);
  } catch (error) {
    console.error("[getTipoPagoById] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al obtener tipo de pago",
    });
  }
};

// ✅ Crear un nuevo tipo de pago
export const createTipoPago = async (req: Request, res: Response) => {
  try {
    const { nombre, descripcion } = req.body;

    const nuevo = await prisma.tipos_pago.create({
      data: { nombre, descripcion },
    });

    res.status(201).json(nuevo);
  } catch (error: any) {
    // Manejar conflicto por unique constraint de nombre
    if (error?.code === "P2002") {
      return sendError(req, res, {
        status: 409,
        code: ERROR_CODES.CONFLICT_DUPLICATE,
        message: "El nombre ya existe",
      });
    }
    console.error("[createTipoPago] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al crear tipo de pago",
    });
  }
};

// ✅ Actualizar tipo de pago
export const updateTipoPago = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { nombre, descripcion } = req.body;

    const actualizado = await prisma.tipos_pago.update({
      where: { id: Number(id) },
      data: { nombre, descripcion },
    });

    res.json(actualizado);
  } catch (error: any) {
    if (error?.code === "P2025") {
      return sendError(req, res, {
        status: 404,
        code: ERROR_CODES.RESOURCE_NOT_FOUND,
        message: "Tipo de pago no encontrado",
      });
    }
    if (error?.code === "P2002") {
      return sendError(req, res, {
        status: 409,
        code: ERROR_CODES.CONFLICT_DUPLICATE,
        message: "El nombre ya existe",
      });
    }
    console.error("[updateTipoPago] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al actualizar tipo de pago",
    });
  }
};

// ✅ Eliminar tipo de pago
export const deleteTipoPago = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.tipos_pago.delete({
      where: { id: Number(id) },
    });

    res.json({ message: "Tipo de pago eliminado correctamente" });
  } catch (error: any) {
    if (error?.code === "P2025") {
      return sendError(req, res, {
        status: 404,
        code: ERROR_CODES.RESOURCE_NOT_FOUND,
        message: "Tipo de pago no encontrado",
      });
    }
    console.error("[deleteTipoPago] error:", error);
    return sendError(req, res, {
      status: 500,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: "Error al eliminar tipo de pago",
    });
  }
};
