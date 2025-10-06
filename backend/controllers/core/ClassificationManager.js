/*
 * Classification Management Handler
 * Manages transaction category operations including creation, retrieval, modification,
 * and deletion with proper user authorization and data integrity.
 */

const asyncHandler = require("express-async-handler");
const { ClassificationEntity, CLASSIFICATION_TYPES } = require("../../model/entities/ClassificationEntity");
const { FinancialRecordEntity } = require("../../model/entities/FinancialRecordEntity");

/**
 * Classification Service Operations
 * Handles all CRUD operations for transaction classifications
 */
class ClassificationManager {

  /**
   * Classification Creation Handler
   * Creates new classification category for authenticated user
   */
  static establishNewClassification = asyncHandler(async (request, response) => {
    const { name, type, classificationLabel, flowDirection } = request.body;
    const authenticatedUserId = request.authenticatedUser;
    const categoryName = name || classificationLabel;
    const categoryType = type || flowDirection;
    
    // Validate required fields
    if (!categoryName || !categoryType) {
      const validationError = new Error("Category name and type are required");
      validationError.status = 400;
      throw validationError;
    }
    
    // Normalize and validate classification label
    const normalizedLabel = categoryName.toLowerCase().trim();
    
    // Validate flow direction
    const validFlowTypes = Object.values(CLASSIFICATION_TYPES);
    if (!validFlowTypes.includes(categoryType.toLowerCase())) {
      const typeError = new Error(`Invalid category type: ${categoryType}. Must be income or expense.`);
      typeError.status = 400;
      throw typeError;
    }
    
    // Check for duplicate classification
    const existingClassification = await ClassificationEntity.findOne({
      classificationLabel: normalizedLabel,
      accountOwner: authenticatedUserId,
      isActive: true
    });
    
    if (existingClassification) {
      const duplicateError = new Error(`Classification '${normalizedLabel}' already exists`);
      duplicateError.status = 409;
      throw duplicateError;
    }
    
    // Create new classification
    const newClassificationData = {
      classificationLabel: normalizedLabel,
      accountOwner: authenticatedUserId,
      flowDirection: categoryType.toLowerCase()
    };
    
    const createdClassification = await ClassificationEntity.create(newClassificationData);
    
    // Transform response to match frontend expectations
    const transformedCategory = {
      _id: createdClassification._id,
      id: createdClassification._id,
      name: createdClassification.classificationLabel,
      type: createdClassification.flowDirection,
      createdAt: createdClassification.createdAt,
      updatedAt: createdClassification.updatedAt
    };
    
    response.status(201).json({
      success: true,
      message: "Classification created successfully",
      category: transformedCategory
    });
  });

  /**
   * Classification Retrieval Handler
   * Fetches all active classifications for authenticated user
   */
  static retrieveUserClassifications = asyncHandler(async (request, response) => {
    const authenticatedUserId = request.authenticatedUser;
    
    // Retrieve active classifications
    const userClassifications = await ClassificationEntity.findByOwner(authenticatedUserId);
    
    // Transform data to match frontend expectations
    const transformedCategories = userClassifications.map(classification => ({
      _id: classification._id,
      id: classification._id, // Add both _id and id for compatibility
      name: classification.classificationLabel,
      type: classification.flowDirection,
      createdAt: classification.createdAt,
      updatedAt: classification.updatedAt
    }));
    
    response.json({
      success: true,
      totalCount: transformedCategories.length,
      categories: transformedCategories
    });
  });

  /**
   * Classification Modification Handler
   * Updates existing classification with validation and transaction updates
   */
  static modifyExistingClassification = asyncHandler(async (request, response) => {
    const classificationId = request.params.id || request.params.classificationId;
    const { flowDirection, classificationLabel, name, type } = request.body;
    const authenticatedUserId = request.authenticatedUser;
    const categoryName = name || classificationLabel;
    const categoryType = type || flowDirection;
    
    // Find target classification
    const targetClassification = await ClassificationEntity.findOne({
      _id: classificationId,
      accountOwner: authenticatedUserId,
      isActive: true
    });
    
    if (!targetClassification) {
      const notFoundError = new Error("Classification not found or access denied");
      notFoundError.status = 404;
      throw notFoundError;
    }
    
    // Store original label for transaction updates
    const originalLabel = targetClassification.classificationLabel;
    
    // Prepare update data
    const updateData = {};
    if (categoryName) {
      const normalizedLabel = categoryName.toLowerCase().trim();
      const duplicateCheck = await ClassificationEntity.findOne({
        classificationLabel: normalizedLabel,
        accountOwner: authenticatedUserId,
        _id: { $ne: classificationId },
        isActive: true
      });
      
      if (duplicateCheck) {
        const duplicateError = new Error(`Classification '${normalizedLabel}' already exists`);
        duplicateError.status = 409;
        throw duplicateError;
      }
      
      updateData.classificationLabel = normalizedLabel;
    }
    
    if (categoryType) {
      const validFlowTypes = Object.values(CLASSIFICATION_TYPES);
      if (!validFlowTypes.includes(categoryType.toLowerCase())) {
        const typeError = new Error(`Invalid category type: ${categoryType}`);
        typeError.status = 400;
        throw typeError;
      }
      updateData.flowDirection = categoryType.toLowerCase();
    }
    
    // Update classification
    const modifiedClassification = await ClassificationEntity.findByIdAndUpdate(
      classificationId,
      updateData,
      { new: true, runValidators: true }
    );
    
    // Update related financial records if label changed
    if (updateData.classificationLabel && originalLabel !== updateData.classificationLabel) {
      await FinancialRecordEntity.updateMany(
        { accountOwner: authenticatedUserId, categoryLabel: originalLabel },
        { $set: { categoryLabel: updateData.classificationLabel } }
      );
    }
    
    response.json({
      success: true,
      message: "Classification updated successfully",
      classification: modifiedClassification
    });
  });

  /**
   * Classification Removal Handler
   * Soft deletes classification and updates related transactions
   */
  static removeClassification = asyncHandler(async (request, response) => {
    const classificationId = request.params.id || request.params.classificationId;
    const authenticatedUserId = request.authenticatedUser;
    
    // Find and verify classification ownership
    const targetClassification = await ClassificationEntity.findOne({
      _id: classificationId,
      accountOwner: authenticatedUserId,
      isActive: true
    });
    
    if (!targetClassification) {
      const notFoundError = new Error("Classification not found or access denied");
      notFoundError.status = 404;
      throw notFoundError;
    }
    
    // Soft delete classification
    await ClassificationEntity.findByIdAndUpdate(
      classificationId,
      { isActive: false },
      { new: true }
    );
    
    // Update related financial records to default classification
    const defaultClassification = "unspecified";
    await FinancialRecordEntity.updateMany(
      { accountOwner: authenticatedUserId, categoryLabel: targetClassification.classificationLabel },
      { $set: { categoryLabel: defaultClassification } }
    );
    
    response.json({
      success: true,
      message: "Classification removed successfully and related records updated"
    });
  });

  /**
   * Classification Type Filtering Handler
   * Retrieves classifications filtered by flow direction (income/expense)
   */
  static getClassificationsByType = asyncHandler(async (request, response) => {
    const { flowType } = request.query;
    const authenticatedUserId = request.authenticatedUser;
    
    let classificationList;
    
    if (flowType && Object.values(CLASSIFICATION_TYPES).includes(flowType.toLowerCase())) {
      classificationList = await ClassificationEntity.findByTypeAndOwner(
        authenticatedUserId, 
        flowType.toLowerCase()
      );
    } else {
      classificationList = await ClassificationEntity.findByOwner(authenticatedUserId);
    }
    
    response.json({
      success: true,
      filterType: flowType || "all",
      totalCount: classificationList.length,
      classifications: classificationList
    });
  });
}

// Export classification management methods
module.exports = {
  establishNewClassification: ClassificationManager.establishNewClassification,
  retrieveUserClassifications: ClassificationManager.retrieveUserClassifications,
  modifyExistingClassification: ClassificationManager.modifyExistingClassification,
  removeClassification: ClassificationManager.removeClassification,
  getClassificationsByType: ClassificationManager.getClassificationsByType
};
