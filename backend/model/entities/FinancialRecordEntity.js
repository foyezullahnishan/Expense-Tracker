/*
 * Financial Record Entity Schema
 * Database model for tracking monetary transactions in the expense management system.
 * Handles income and expense recording with detailed financial information.
 */

const mongoose = require("mongoose");

// Financial flow type constants
const FINANCIAL_FLOW_TYPES = {
  INFLOW: "income",
  OUTFLOW: "expense"
};

// Transaction status enumeration
const RECORD_STATUS = {
  ACTIVE: "active",
  ARCHIVED: "archived",
  PENDING: "pending"
};

/**
 * Financial Record Schema Definition
 * Comprehensive structure for monetary transaction tracking
 */
const financialRecordSchema = new mongoose.Schema({
  // Account owner reference
  accountOwner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "AccountEntity",
    required: [true, "Financial record must be associated with an account"],
    index: true
  },
  
  // Transaction flow type (income or expense)
  transactionFlow: {
    type: String,
    required: [true, "Transaction flow type is mandatory"],
    enum: {
      values: Object.values(FINANCIAL_FLOW_TYPES),
      message: "Transaction flow must be either income or expense"
    },
    index: true
  },
  
  // Classification category for organization
  categoryLabel: {
    type: String,
    required: [true, "Category classification is required"],
    trim: true,
    lowercase: true,
    default: "unspecified",
    maxlength: [100, "Category label cannot exceed 100 characters"]
  },
  
  // Monetary value of the transaction
  monetaryAmount: {
    type: Number,
    required: [true, "Monetary amount is mandatory"],
    min: [0.01, "Amount must be greater than 0"],
    max: [999999999.99, "Amount cannot exceed 999,999,999.99"],
    set: v => Math.round(v * 100) / 100 
  },
  
  // Transaction occurrence timestamp
  transactionDate: {
    type: Date,
    required: [true, "Transaction date is required"],
    default: Date.now,
    index: true
  },
  
  // Descriptive information about the transaction
  transactionDescription: {
    type: String,
    required: false,
    trim: true,
    maxlength: [500, "Description cannot exceed 500 characters"]
  },
  
  // Record status for management
  recordStatus: {
    type: String,
    enum: Object.values(RECORD_STATUS),
    default: RECORD_STATUS.ACTIVE,
    index: true
  },
  
  // Geographic location (optional)
  transactionLocation: {
    type: String,
    trim: true,
    maxlength: [100, "Location cannot exceed 100 characters"]
  },
  
  // Payment method reference
  paymentMethod: {
    type: String,
    trim: true,
    maxlength: [50, "Payment method cannot exceed 50 characters"]
  }
}, {
  timestamps: true,
  collection: 'financial_records',
  toJSON: {
    transform: function(doc, ret) {
      ret.recordId = ret._id;
      delete ret._id;
      delete ret.__v;
      return ret;
    }
  }
});

// Compound indexes for efficient querying
financialRecordSchema.index({ accountOwner: 1, transactionDate: -1 });
financialRecordSchema.index({ accountOwner: 1, transactionFlow: 1, transactionDate: -1 });
financialRecordSchema.index({ accountOwner: 1, categoryLabel: 1, transactionDate: -1 });

// Pre-save middleware for data validation and normalization
financialRecordSchema.pre('save', function(next) {
  // Normalize category label
  if (this.categoryLabel) {
    this.categoryLabel = this.categoryLabel.toLowerCase().trim();
  }
  
  // Ensure future dates are not allowed beyond reasonable limits
  if (this.transactionDate > new Date()) {
    this.transactionDate = new Date();
  }
  
  next();
});

// Instance methods
financialRecordSchema.methods = {
  /**
   * Check if record is active
   */
  isActiveRecord: function() {
    return this.recordStatus === RECORD_STATUS.ACTIVE;
  },
  
  /**
   * Format monetary amount for display
   */
  getFormattedAmount: function() {
    return parseFloat(this.monetaryAmount.toFixed(2));
  }
};

// Static methods for financial record operations
financialRecordSchema.statics = {
  /**
   * Find records by owner within date range
   */
  findByOwnerAndDateRange: function(accountId, startDate, endDate) {
    const query = { 
      accountOwner: accountId, 
      recordStatus: RECORD_STATUS.ACTIVE 
    };
    
    if (startDate || endDate) {
      query.transactionDate = {};
      if (startDate) query.transactionDate.$gte = new Date(startDate);
      if (endDate) query.transactionDate.$lte = new Date(endDate);
    }
    
    return this.find(query).sort({ transactionDate: -1 });
  },
  
  /**
   * Calculate total by flow type and owner
   */
  calculateTotalByFlowType: function(accountId, flowType) {
    return this.aggregate([
      {
        $match: {
          accountOwner: new mongoose.Types.ObjectId(accountId),
          transactionFlow: flowType,
          recordStatus: RECORD_STATUS.ACTIVE
        }
      },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: "$monetaryAmount" }
        }
      }
    ]);
  }
};

// Create and export the Financial Record model
const FinancialRecordEntity = mongoose.model("FinancialRecordEntity", financialRecordSchema);

module.exports = {
  FinancialRecordEntity,
  FINANCIAL_FLOW_TYPES,
  RECORD_STATUS
};
