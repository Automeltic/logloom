import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';

export function validate(schema: Joi.ObjectSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message
      }));
      res.status(400).json({ success: false, error: 'Validation failed', details: errors });
      return;
    }
    next();
  };
}

export function validateQuery(schema: Joi.ObjectSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error } = schema.validate(req.query, { abortEarly: false });
    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message
      }));
      res.status(400).json({ success: false, error: 'Validation failed', details: errors });
      return;
    }
    next();
  };
}

export const schemas = {
  register: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(8).required(),
    role: Joi.string().valid('admin', 'viewer').default('viewer')
  }),

  login: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
  }),

  createStream: Joi.object({
    name: Joi.string().min(1).max(255).required(),
    description: Joi.string().allow('').default(''),
    retentionDays: Joi.number().integer().min(1).max(365).default(30)
  }),

  updateStream: Joi.object({
    name: Joi.string().min(1).max(255),
    description: Joi.string().allow(''),
    retentionDays: Joi.number().integer().min(1).max(365)
  }),

  createAlert: Joi.object({
    name: Joi.string().min(1).max(255).required(),
    streamId: Joi.string().uuid().required(),
    dslExpression: Joi.string().required(),
    notificationTargets: Joi.array().items(
      Joi.object({
        type: Joi.string().valid('webpush', 'webhook', 'email').required(),
        endpoint: Joi.string().required()
      })
    ).min(1).required()
  }),

  updateAlert: Joi.object({
    name: Joi.string().min(1).max(255),
    dslExpression: Joi.string(),
    enabled: Joi.boolean(),
    notificationTargets: Joi.array().items(
      Joi.object({
        type: Joi.string().valid('webpush', 'webhook', 'email').required(),
        endpoint: Joi.string().required()
      })
    ).min(1)
  }),

  createDashboard: Joi.object({
    name: Joi.string().min(1).max(255).required(),
    layout: Joi.array().items(
      Joi.object({
        i: Joi.string().required(),
        x: Joi.number().integer().min(0).required(),
        y: Joi.number().integer().min(0).required(),
        w: Joi.number().integer().min(1).required(),
        h: Joi.number().integer().min(1).required()
      })
    ).default([])
  }),

  updateDashboard: Joi.object({
    name: Joi.string().min(1).max(255),
    layout: Joi.array().items(
      Joi.object({
        i: Joi.string().required(),
        x: Joi.number().integer().min(0).required(),
        y: Joi.number().integer().min(0).required(),
        w: Joi.number().integer().min(1).required(),
        h: Joi.number().integer().min(1).required()
      })
    )
  }),

  createWidget: Joi.object({
    type: Joi.string().valid('heatmap', 'trend', 'timeline', 'bar', 'pie', 'table').required(),
    title: Joi.string().min(1).max(255).required(),
    config: Joi.object({
      streamId: Joi.string().uuid(),
      filters: Joi.object(),
      timeRange: Joi.object({
        type: Joi.string().valid('relative', 'absolute'),
        value: Joi.number(),
        from: Joi.date().iso(),
        to: Joi.date().iso()
      }),
      chartOptions: Joi.object()
    }).default({}),
    position: Joi.object({
      i: Joi.string().required(),
      x: Joi.number().integer().min(0).required(),
      y: Joi.number().integer().min(0).required(),
      w: Joi.number().integer().min(1).required(),
      h: Joi.number().integer().min(1).required()
    }).required()
  }),

  updateWidget: Joi.object({
    title: Joi.string().min(1).max(255),
    config: Joi.object({
      streamId: Joi.string().uuid(),
      filters: Joi.object(),
      timeRange: Joi.object({
        type: Joi.string().valid('relative', 'absolute'),
        value: Joi.number(),
        from: Joi.date().iso(),
        to: Joi.date().iso()
      }),
      chartOptions: Joi.object()
    }),
    position: Joi.object({
      i: Joi.string().required(),
      x: Joi.number().integer().min(0).required(),
      y: Joi.number().integer().min(0).required(),
      w: Joi.number().integer().min(1).required(),
      h: Joi.number().integer().min(1).required()
    })
  }),

  pushSubscription: Joi.object({
    endpoint: Joi.string().uri().required(),
    keys: Joi.object({
      p256dh: Joi.string().required(),
      auth: Joi.string().required()
    }).required()
  }),

  queryEvents: Joi.object({
    severity: Joi.alternatives().try(
      Joi.string(),
      Joi.array().items(Joi.string())
    ),
    from: Joi.date().iso(),
    to: Joi.date().iso(),
    search: Joi.string(),
    limit: Joi.number().integer().min(1).max(1000).default(50),
    cursor: Joi.string()
  }),

  pagination: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(50)
  })
};
