/*
 * Financial Record Management Handler
 * Manages monetary transaction operations including creation, retrieval, filtering,
 * modification, and deletion with comprehensive financial tracking capabilities.
 */

const asyncHandler = require("express-async-handler");
const mongoose = require("mongoose");
const { FinancialRecordEntity, FINANCIAL_FLOW_TYPES, RECORD_STATUS } = require("../../model/entities/FinancialRecordEntity");
const { ClassificationEntity } = require("../../model/entities/ClassificationEntity");

/**
 * Financial Transaction Service
 * Comprehensive service for managing financial records and transactions
 */
class FinancialRecordService {

  /**
   * Transaction Creation Handler
   * Creates new financial record with validation and classification
   */
  static createFinancialRecord = asyncHandler(async (request, response) => {
    const { 
      transactionFlow, 
      categoryLabel, 
      monetaryAmount, 
      transactionDate, 
      transactionDescription,
      transactionLocation,
      paymentMethod,
      // Frontend field names
      type,
      category,
      amount,
      date,
      description
    } = request.body;
    
    const authenticatedUserId = request.authenticatedUser;
    
    const transactionType = type || transactionFlow;
    const transactionCategory = category || categoryLabel;
    const transactionAmount = amount || monetaryAmount;
    const transactionDateValue = date || transactionDate;
    const transactionDesc = description || transactionDescription;
    
    // Validate mandatory fields
    if (!transactionAmount || !transactionType || !transactionDateValue) {
      const validationError = new Error("Transaction type, amount, and date are required");
      validationError.status = 400;
      throw validationError;
    }
    
    // Validate transaction flow type
    const validFlowTypes = Object.values(FINANCIAL_FLOW_TYPES);
    if (!validFlowTypes.includes(transactionType.toLowerCase())) {
      const flowError = new Error(`Invalid transaction type: ${transactionType}. Must be income or expense.`);
      flowError.status = 400;
      throw flowError;
    }
    
    // Convert amount to number for validation
    const numericAmount = parseFloat(transactionAmount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      const amountError = new Error("Transaction amount must be a positive number");
      amountError.status = 400;
      throw amountError;
    }
    
    // Prepare financial record data
    const recordData = {
      accountOwner: authenticatedUserId,
      transactionFlow: transactionType.toLowerCase(),
      categoryLabel: transactionCategory || "unspecified",
      monetaryAmount: numericAmount,
      transactionDate: new Date(transactionDateValue),
      transactionDescription: transactionDesc || "",
      transactionLocation: transactionLocation || "",
      paymentMethod: paymentMethod || "",
      recordStatus: RECORD_STATUS.ACTIVE
    };
    
    // Create financial record
    const newFinancialRecord = await FinancialRecordEntity.create(recordData);
    
    // Transform response to match frontend expectations
    const transformedRecord = {
      _id: newFinancialRecord._id,
      id: newFinancialRecord._id,
      type: newFinancialRecord.transactionFlow,
      category: newFinancialRecord.categoryLabel,
      amount: newFinancialRecord.monetaryAmount,
      date: newFinancialRecord.transactionDate,
      description: newFinancialRecord.transactionDescription,
      location: newFinancialRecord.transactionLocation,
      paymentMethod: newFinancialRecord.paymentMethod,
      createdAt: newFinancialRecord.createdAt,
      updatedAt: newFinancialRecord.updatedAt
    };
    
    response.status(201).json({
      success: true,
      message: "Financial record created successfully",
      transaction: transformedRecord
    });
  });

  /**
   * Advanced Transaction Filtering Handler
   * Retrieves financial records with comprehensive filtering options
   */
  static getFilteredFinancialRecords = asyncHandler(async (request, response) => {
    const { 
      startDate, 
      endDate, 
      transactionFlow, 
      categoryLabel, 
      minAmount, 
      maxAmount,
      sortBy = 'transactionDate',
      sortOrder = 'desc'
    } = request.query;
    
    const authenticatedUserId = request.authenticatedUser;
    
    // Initialize base filter
    const filterCriteria = { 
      accountOwner: authenticatedUserId,
      recordStatus: RECORD_STATUS.ACTIVE
    };

    // Apply date range filters
    if (startDate || endDate) {
      filterCriteria.transactionDate = {};
      if (startDate) {
        filterCriteria.transactionDate.$gte = new Date(startDate);
      }
      if (endDate) {
        filterCriteria.transactionDate.$lte = new Date(endDate);
      }
    }
    
    // Apply transaction flow filter
    if (transactionFlow && Object.values(FINANCIAL_FLOW_TYPES).includes(transactionFlow.toLowerCase())) {
      filterCriteria.transactionFlow = transactionFlow.toLowerCase();
    }
    
    // Apply category filter with special handling
    if (categoryLabel) {
      if (categoryLabel.toLowerCase() === "all") {
        // No category filter needed
      } else if (categoryLabel.toLowerCase() === "unspecified") {
        filterCriteria.categoryLabel = "unspecified";
      } else {
        filterCriteria.categoryLabel = categoryLabel.toLowerCase();
      }
    }
    
    // Apply amount range filters
    if (minAmount || maxAmount) {
      filterCriteria.monetaryAmount = {};
      if (minAmount) {
        filterCriteria.monetaryAmount.$gte = parseFloat(minAmount);
      }
      if (maxAmount) {
        filterCriteria.monetaryAmount.$lte = parseFloat(maxAmount);
      }
    }
    
    // Prepare sort configuration
    const sortConfig = {};
    const validSortFields = ['transactionDate', 'monetaryAmount', 'categoryLabel', 'createdAt'];
    const sortField = validSortFields.includes(sortBy) ? sortBy : 'transactionDate';
    sortConfig[sortField] = sortOrder === 'asc' ? 1 : -1;
    
    // Execute query with filters and sorting
    const financialRecords = await FinancialRecordEntity
      .find(filterCriteria)
      .sort(sortConfig)
      .lean();

    // Transform data to match frontend expectations
    const transformedRecords = financialRecords.map(record => ({
      _id: record._id,
      id: record._id, // Add both _id and id for compatibility
      type: record.transactionFlow,
      category: record.categoryLabel,
      amount: record.monetaryAmount,
      date: record.transactionDate,
      description: record.transactionDescription,
      location: record.transactionLocation,
      paymentMethod: record.paymentMethod,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt
    }));
    
    // Calculate summary statistics
    const summaryStats = await FinancialRecordEntity.aggregate([
      { $match: filterCriteria },
      {
        $group: {
          _id: "$transactionFlow",
          totalAmount: { $sum: "$monetaryAmount" },
          recordCount: { $sum: 1 }
        }
      }
    ]);
    
    response.json({
      success: true,
      totalRecords: transformedRecords.length,
      appliedFilters: {
        dateRange: { startDate, endDate },
        transactionFlow,
        categoryLabel,
        amountRange: { minAmount, maxAmount }
      },
      summaryStatistics: summaryStats,
      transactions: transformedRecords
    });
  });

  /**
   * Transaction Modification Handler
   * Updates existing financial record with validation
   */
  static updateFinancialRecord = asyncHandler(async (request, response) => {
    const recordId = request.params.id || request.params.recordId;
    const updateData = request.body;
    const authenticatedUserId = request.authenticatedUser;
    
    if (updateData.type && !updateData.transactionFlow) {
      updateData.transactionFlow = updateData.type;
    }
    if (updateData.category && !updateData.categoryLabel) {
      updateData.categoryLabel = updateData.category;
    }
    if (updateData.amount && !updateData.monetaryAmount) {
      updateData.monetaryAmount = updateData.amount;
    }
    if (updateData.date && !updateData.transactionDate) {
      updateData.transactionDate = updateData.date;
    }
    if (updateData.description && !updateData.transactionDescription) {
      updateData.transactionDescription = updateData.description;
    }
    
    // Find target record
    const targetRecord = await FinancialRecordEntity.findOne({
      _id: recordId,
      accountOwner: authenticatedUserId,
      recordStatus: RECORD_STATUS.ACTIVE
    });
    
    if (!targetRecord) {
      const notFoundError = new Error("Financial record not found or access denied");
      notFoundError.status = 404;
      throw notFoundError;
    }
    
    // Validate update data
    if (updateData.monetaryAmount) {
      const numericAmount = parseFloat(updateData.monetaryAmount);
      if (isNaN(numericAmount) || numericAmount <= 0) {
        const amountError = new Error("Monetary amount must be a positive number");
        amountError.status = 400;
        throw amountError;
      }
      updateData.monetaryAmount = numericAmount;
    }
    
    if (updateData.transactionFlow) {
      const validFlowTypes = Object.values(FINANCIAL_FLOW_TYPES);
      if (!validFlowTypes.includes(updateData.transactionFlow.toLowerCase())) {
        const flowError = new Error(`Invalid transaction flow: ${updateData.transactionFlow}`);
        flowError.status = 400;
        throw flowError;
      }
      updateData.transactionFlow = updateData.transactionFlow.toLowerCase();
    }
    
    if (updateData.transactionDate) {
      updateData.transactionDate = new Date(updateData.transactionDate);
    }
    
    // Update record
    const updatedRecord = await FinancialRecordEntity.findByIdAndUpdate(
      recordId,
      updateData,
      { 
        new: true, 
        runValidators: true 
      }
    );
    
    response.json({
      success: true,
      message: "Financial record updated successfully",
      record: updatedRecord
    });
  });

  /**
   * Transaction Removal Handler
   * Removes financial record with soft deletion option
   */
  static removeFinancialRecord = asyncHandler(async (request, response) => {
    const recordId = request.params.id || request.params.recordId;
    const { softDelete = true } = request.query;
    const authenticatedUserId = request.authenticatedUser;
    
    // Find target record
    const targetRecord = await FinancialRecordEntity.findOne({
      _id: recordId,
      accountOwner: authenticatedUserId
    });
    
    if (!targetRecord) {
      const notFoundError = new Error("Financial record not found or access denied");
      notFoundError.status = 404;
      throw notFoundError;
    }
    
    if (softDelete === 'true' || softDelete === true) {
      // Soft delete - mark as archived
      await FinancialRecordEntity.findByIdAndUpdate(
        recordId,
        { recordStatus: RECORD_STATUS.ARCHIVED }
      );
      
      response.json({
        success: true,
        message: "Financial record archived successfully"
      });
    } else {
      // Hard delete - permanently remove
      await FinancialRecordEntity.findByIdAndDelete(recordId);
      
      response.json({
        success: true,
        message: "Financial record permanently deleted"
      });
    }
  });

  /**
   * Financial Summary Handler
   * Provides comprehensive financial summaries and analytics
   */
  static getFinancialSummary = asyncHandler(async (request, response) => {
    const { period = 'month', year, month } = request.query;
    const authenticatedUserId = request.authenticatedUser;
    
    // Calculate date range based on period
    let dateFilter = {};
    const currentDate = new Date();
    
    if (period === 'month') {
      const targetYear = year ? parseInt(year) : currentDate.getFullYear();
      const targetMonth = month ? parseInt(month) - 1 : currentDate.getMonth();
      
      dateFilter = {
        transactionDate: {
          $gte: new Date(targetYear, targetMonth, 1),
          $lt: new Date(targetYear, targetMonth + 1, 1)
        }
      };
    } else if (period === 'year') {
      const targetYear = year ? parseInt(year) : currentDate.getFullYear();
      dateFilter = {
        transactionDate: {
          $gte: new Date(targetYear, 0, 1),
          $lt: new Date(targetYear + 1, 0, 1)
        }
      };
    }
    
    // Aggregate financial data
    const financialSummary = await FinancialRecordEntity.aggregate([
      {
        $match: {
          accountOwner: new mongoose.Types.ObjectId(authenticatedUserId),
          recordStatus: RECORD_STATUS.ACTIVE,
          ...dateFilter
        }
      },
      {
        $group: {
          _id: "$transactionFlow",
          totalAmount: { $sum: "$monetaryAmount" },
          recordCount: { $sum: 1 },
          averageAmount: { $avg: "$monetaryAmount" }
        }
      }
    ]);
    
    // Calculate category breakdown
    const categoryBreakdown = await FinancialRecordEntity.aggregate([
      {
        $match: {
          accountOwner: new mongoose.Types.ObjectId(authenticatedUserId),
          recordStatus: RECORD_STATUS.ACTIVE,
          ...dateFilter
        }
      },
      {
        $group: {
          _id: {
            category: "$categoryLabel",
            flow: "$transactionFlow"
          },
          totalAmount: { $sum: "$monetaryAmount" },
          recordCount: { $sum: 1 }
        }
      },
      {
        $sort: { totalAmount: -1 }
      }
    ]);
    
    response.json({
      success: true,
      period,
      summaryData: {
        overview: financialSummary,
        categoryBreakdown: categoryBreakdown
      }
    });
  });
}

// Export financial record service methods
module.exports = {
  createFinancialRecord: FinancialRecordService.createFinancialRecord,
  getFilteredFinancialRecords: FinancialRecordService.getFilteredFinancialRecords,
  updateFinancialRecord: FinancialRecordService.updateFinancialRecord,
  removeFinancialRecord: FinancialRecordService.removeFinancialRecord,
  getFinancialSummary: FinancialRecordService.getFinancialSummary
};
