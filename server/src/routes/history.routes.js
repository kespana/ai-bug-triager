import express from 'express';
import { handleHistory } from '../controllers/history.controller.js';

export const historyRouter = express.Router();

historyRouter.get('/history', handleHistory);
