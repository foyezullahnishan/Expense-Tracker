/*
 * Classification Schema Definition
 * Database model for transaction categorization system in financial tracking application.
 * Handles income and expense classification for better financial organization.
 */

const mongoose = require("mongoose");

// Classification type enumeration
const CLASSIFICATION_TYPES = {
  REVENUE: "income",
  EXPENDITURE: "expense"
};

/**
 * Classification Entity Schema
 * Defines structure for transaction categories with user ownership
 */
const classificationSchema = new mongoose.Schema({
  // Owner reference - links classification to specific user account
  accountOwner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "AccountEntity",
    required: [true, "Classification must belong to an account owner"],
    index: true
  },
  
  // Classification label for identification
  classificationLabel: {
    type: String,
    required: [true, "Classification label is mandatory"],
    trim: true,
    lowercase: true,
    minlength: [2, "Classification label must be at least 2 characters"],
    maxlength: [50, "Classification label cannot exceed 50 characters"],
    default: "unspecified"
  },
  
  // Financial flow direction indicator
  flowDirection: {
    type: String,
    required: [true, "Flow direction must be specified"],
    enum: {
      values: Object.values(CLASSIFICATION_TYPES),
      message: "Flow direction must be either income or expense"
    },
    index: true
  },
  
  // Classification status for soft deletion
  isActive: {
    type: Boolean,
    default: true,
    index: true
  }
}, {
  timestamps: true,
  collection: 'classifications',
  toJSON: {
    transform: function(doc, ret) {
      ret.classificationId = ret._id;
      delete ret._id;
      delete ret.__v;
      return ret;
    }
  }
});

// Compound index for efficient querying
classificationSchema.index({ accountOwner: 1, classificationLabel: 1 }, { unique: true });

// Pre-save middleware for data normalization
classificationSchema.pre('save', function(next) {
  if (this.classificationLabel) {
    this.classificationLabel = this.classificationLabel.toLowerCase().trim();
  }
  next();
});

// Static methods for classification management
classificationSchema.statics = {
  /**
   * Find classifications by account owner
   */
  findByOwner: function(accountId) {
    return this.find({ accountOwner: accountId, isActive: true })
               .sort({ classificationLabel: 1 });
  },
  
  /**
   * Find classifications by type and owner
   */
  findByTypeAndOwner: function(accountId, flowType) {
    return this.find({ 
      accountOwner: accountId, 
      flowDirection: flowType,
      isActive: true 
    }).sort({ classificationLabel: 1 });
  }
};

// Export classification model
const ClassificationEntity = mongoose.model("ClassificationEntity", classificationSchema);

module.exports = {
  ClassificationEntity,
  CLASSIFICATION_TYPES
};
