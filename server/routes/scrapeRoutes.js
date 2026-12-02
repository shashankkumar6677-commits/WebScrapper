const express = require('express');
const ScrapedData = require('../models/ScrapedData');
const { protect } = require('../middleware/authMiddleware');
const { scrapeWebsite } = require('../services/scraperService');

const router = express.Router();

router.use(protect);

// POST /api/scrape - Scrape a URL and insert into scraped_data collection
router.post('/', async (req, res, next) => {
  try {
    const { url } = req.body || {};
    if (!url || typeof url !== 'string') {
      res.status(400);
      throw new Error('A valid URL is required');
    }

    const scraped = await scrapeWebsite(url.trim());
    const record = await ScrapedData.create({
      user: req.user._id,
      ...scraped,
    });

    res.status(201).json({ record });
  } catch (err) {
    if (err.statusCode) res.status(err.statusCode);
    next(err);
  }
});

// GET /api/scrape - Retrieve all scraped records for the authenticated user
router.get('/', async (req, res, next) => {
  try {
    const { search } = req.query;
    const filter = { user: req.user._id };

    if (search && typeof search === 'string' && search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ url: regex }, { title: regex }, { description: regex }];
    }

    const records = await ScrapedData.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ records });
  } catch (err) {
    next(err);
  }
});

// GET /api/scrape/:id - Retrieve a single scraped record
router.get('/:id', async (req, res, next) => {
  try {
    const record = await ScrapedData.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).lean();

    if (!record) {
      res.status(404);
      throw new Error('Scraped record not found');
    }

    res.json({ record });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/scrape/:id - Delete a scraped record
router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await ScrapedData.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!deleted) {
      res.status(404);
      throw new Error('Scraped record not found');
    }

    res.json({ message: 'Scraped record deleted successfully', id: req.params.id });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

