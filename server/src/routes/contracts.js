import fs from 'fs';
import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  listContractJobs,
  listJobDocuments,
  readJobDocumentFile,
  saveJobDocument,
} from '../services/contractDocuments.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const router = Router();

router.get('/', requireAuth, requireRole('business', 'cleaning_agency', 'agency_staff', 'admin'), async (req, res) => {
  try {
    res.json(await listContractJobs(req.user));
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.get('/:requestId', requireAuth, async (req, res) => {
  try {
    res.json(await listJobDocuments(req.user, req.params.requestId));
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.post('/:requestId', requireAuth, (req, res) => {
  upload.single('file')(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Could not read that file' });
    try {
      if (!req.file) return res.status(400).json({ error: 'Choose a PDF or image file' });
      const doc = await saveJobDocument(req.user, req.params.requestId, {
        kind: req.body.kind,
        label: req.body.label,
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
      });
      res.status(201).json(doc);
    } catch (error) {
      res.status(error.status || 500).json({ error: error.message });
    }
  });
});

router.get('/:requestId/:documentId/file', requireAuth, async (req, res) => {
  try {
    const found = await readJobDocumentFile(req.user, req.params.requestId, req.params.documentId);
    res.setHeader('Content-Type', found.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${found.downloadName}"`);
    fs.createReadStream(found.filePath).pipe(res);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

export default router;
