const mongoose = require('mongoose');

const linkSchema = new mongoose.Schema(
  {
    text: { type: String, trim: true, default: '' },
    href: { type: String, trim: true, required: true },
  },
  { _id: false }
);

const imageSchema = new mongoose.Schema(
  {
    src: { type: String, trim: true, required: true },
    alt: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const scrapedDataSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    url: {
      type: String,
      required: [true, 'URL is required'],
      trim: true,
      validate: {
        validator(value) {
          try {
            const parsed = new URL(value);
            return parsed.protocol === 'http:' || parsed.protocol === 'https:';
          } catch {
            return false;
          }
        },
        message: 'URL must be a valid http:// or https:// address',
      },
    },
    title: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    headings: {
      h1: { type: [String], default: [] },
      h2: { type: [String], default: [] },
      h3: { type: [String], default: [] },
    },
    links: {
      type: [linkSchema],
      default: [],
    },
    images: {
      type: [imageSchema],
      default: [],
    },
    textPreview: {
      type: String,
      default: '',
    },
    statusCode: {
      type: Number,
      default: 200,
    },
    scrapedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: 'scraped_data',
    timestamps: true,
  }
);

module.exports = mongoose.model('ScrapedData', scrapedDataSchema);

