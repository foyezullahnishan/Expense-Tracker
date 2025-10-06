/*
 * Financial Record API Routes
 * Defines comprehensive endpoints for monetary transaction management in the financial tracking system
 * with advanced filtering, analytics, and CRUD operations.
 */

const express = require("express");
const financialRecordController = require("../../controllers/core/FinancialRecordService");
const { verifyAuthentication } = require("../../middlewares/security/AuthenticationGuard");

// Initialize Express Router for financial record routes
const financialRecordRouter = express.Router();

/**
 * Financial Record Management Route Definitions
 * All routes require authentication and provide comprehensive transaction management
 */

// ====================
// FINANCIAL RECORD CRUD OPERATIONS
// ====================

/**
 * Financial Record Creation Endpoint
 * POST /api/v1/transactions/create
 * Creates a new financial transaction (income or expense)
 * Required fields: transactionFlow, monetaryAmount, transactionDate
 * Optional fields: categoryLabel, transactionDescription, transactionLocation, paymentMethod
 * Requires: Valid JWT token
 */
financialRecordRouter.post(
  "/api/v1/transactions/create",
  verifyAuthentication,
  financialRecordController.createFinancialRecord
);

/**
 * Advanced Financial Record Filtering Endpoint
 * GET /api/v1/transactions/lists

 */
financialRecordRouter.get(
  "/api/v1/transactions/lists",
  verifyAuthentication,
  financialRecordController.getFilteredFinancialRecords
);

/**
 * Financial Record Update Endpoint
 * PUT /api/v1/transactions/update/:id
 * Updates an existing financial record with new information
 * Validates ownership and data integrity before updating
 * Requires: Valid JWT token, record ownership
 */
financialRecordRouter.put(
  "/api/v1/transactions/update/:id",
  verifyAuthentication,
  financialRecordController.updateFinancialRecord
);

/**
 * Financial Record Deletion Endpoint
 * DELETE /api/v1/transactions/delete/:id
 * Removes a financial record (soft delete by default)
 */
financialRecordRouter.delete(
  "/api/v1/transactions/delete/:id",
  verifyAuthentication,
  financialRecordController.removeFinancialRecord
);

// ====================
// FINANCIAL ANALYTICS AND REPORTING
// ====================

/**
 * Financial Summary Endpoint
 * GET /api/v1/transactions/summary

 */
financialRecordRouter.get(
  "/api/v1/transactions/summary",
  verifyAuthentication,
  financialRecordController.getFinancialSummary
);

// ====================
// ROUTE PARAMETER VALIDATION MIDDLEWARE
// ====================

/**
 * Record ID Parameter Validator
 * Validates that the id parameter is a valid MongoDB ObjectId
 */
financialRecordRouter.param('id', (request, response, next, id) => {
  // MongoDB ObjectId format validation
  const objectIdPattern = /^[0-9a-fA-F]{24}$/;
  
  if (!objectIdPattern.test(id)) {
    const validationError = new Error("Invalid financial record ID format");
    validationError.status = 400;
    return next(validationError);
  }
  
  // Attach validated ID to request
  request.validatedRecordId = id;
  next();
});

// ====================
// QUERY PARAMETER VALIDATION MIDDLEWARE
// ====================

/**
 * Date Range Validation Middleware
 * Validates date query parameters and ensures logical date ranges
 */
const validateDateRange = (request, response, next) => {
  const { startDate, endDate } = request.query;
  
  if (startDate && isNaN(Date.parse(startDate))) {
    const dateError = new Error("Invalid startDate format. Use YYYY-MM-DD");
    dateError.status = 400;
    return next(dateError);
  }
  
  if (endDate && isNaN(Date.parse(endDate))) {
    const dateError = new Error("Invalid endDate format. Use YYYY-MM-DD");
    dateError.status = 400;
    return next(dateError);
  }
  
  if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
    const rangeError = new Error("startDate cannot be later than endDate");
    rangeError.status = 400;
    return next(rangeError);
  }
  
  next();
};

// Apply date validation to relevant routes
financialRecordRouter.get("/api/transactions", validateDateRange);
financialRecordRouter.get("/api/transactions/summary", validateDateRange);



// Export financial record router
module.exports = financialRecordRouter;
