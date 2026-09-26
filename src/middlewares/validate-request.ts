import { Request, Response, NextFunction } from "express";
import { ZodTypeAny } from "zod";

type Options = { blocking?: boolean };

export function validateRequest(schema: ZodTypeAny, options: Options = { blocking: false }) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = schema.safeParse(req.body);
      if (!result.success) {
        // Log details server-side to help migration and debugging
        console.warn("[validateRequest] Zod validation failed:", result.error.format());
        // Attach errors for later middleware or handlers to inspect
        (req as any).validation = { success: false, error: result.error.format() };

        if (options.blocking) {
          return res.status(400).json({ message: "Validation failed", details: result.error.format() });
        }
      } else {
        (req as any).validation = { success: true, data: result.data };
      }
    } catch (err) {
      console.warn("[validateRequest] unexpected error:", err);
      (req as any).validation = { success: false, error: err };
      if (options.blocking) {
        return res.status(400).json({ message: "Validation error" });
      }
    }

    return next();
  };
}

export default validateRequest;
