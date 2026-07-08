import express from 'express';
import { handleTriage } from '../controllers/triage.controller.js';

export const triageRouter = express.Router();

triageRouter.post('/triage', handleTriage);
