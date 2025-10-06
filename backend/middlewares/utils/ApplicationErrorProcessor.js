/*
 * Global Error Processing Middleware
 * Centralized error handling system for the financial tracking application
 * with comprehensive error categorization and client-friendly responses.
 */

/**
 * Application Error Handler Class
 * Provides structured error processing and response formatting
 */
class ApplicationErrorProcessor {
  
  /**
   * Main Error Processing Handler
   * Processes all application errors and formats appropriate responses
   */
  static processApplicationError = (error, request, response, next) => {
    // Initialize error response structure
    let errorResponse = {
      success: false,
      error: {
        message: error.message || "An unexpected error occurred",
        timestamp: new Date().toISOString(),
        path: request.originalUrl,
        method: request.method
      }
    };
    
    // Determine error status code
    const statusCode = ApplicationErrorProcessor.determineStatusCode(error);
    
    // Add error details based on environment
    if (process.env.NODE_ENV === 'development') {
      errorResponse.error.stack = error.stack;
      errorResponse.error.details = error;
    }
    
    // Process specific error types
    errorResponse = ApplicationErrorProcessor.processSpecificErrors(error, errorResponse);
    
    // Log error for monitoring
    ApplicationErrorProcessor.logError(error, request);
    
    // Send error response
    response.status(statusCode).json(errorResponse);
  };
  
  /**
   * Status Code Determination
   * Maps different error types to appropriate HTTP status codes
   */
  static determineStatusCode(error) {
    // Check for explicit status code
    if (error.status || error.statusCode) {
      return error.status || error.statusCode;
    }
    
    // Map error types to status codes
    const errorTypeMap = {
      'ValidationError': 400,
      'CastError': 400,
      'AuthenticationError': 401,
      'JsonWebTokenError': 401,
      'TokenExpiredError': 401,
      'MongoError': 409,
      'MulterError': 400
    };
    
    return errorTypeMap[error.name] || 500;
  }
  
  /**
   * Specific Error Type Processing
   * Handles different error categories with custom formatting
   */
  static processSpecificErrors(error, errorResponse) {
    switch (error.name) {
      case 'ValidationError':
        return ApplicationErrorProcessor.handleValidationError(error, errorResponse);
      
      case 'CastError':
        return ApplicationErrorProcessor.handleCastError(error, errorResponse);
      
      case 'MongoError':
        return ApplicationErrorProcessor.handleMongoError(error, errorResponse);
      
      case 'JsonWebTokenError':
      case 'TokenExpiredError':
        return ApplicationErrorProcessor.handleAuthenticationError(error, errorResponse);
      
      case 'MulterError':
        return ApplicationErrorProcessor.handleFileUploadError(error, errorResponse);
      
      default:
        return ApplicationErrorProcessor.handleGenericError(error, errorResponse);
    }
  }
  
  /**
   * Validation Error Handler
   * Processes mongoose validation errors
   */
  static handleValidationError(error, errorResponse) {
    const validationErrors = {};
    
    // Extract field-specific validation errors
    if (error.errors) {
      Object.keys(error.errors).forEach(field => {
        validationErrors[field] = error.errors[field].message;
      });
    }
    
    errorResponse.error.message = "Validation failed";
    errorResponse.error.type = "ValidationError";
    errorResponse.error.fields = validationErrors;
    
    return errorResponse;
  }
  
  /**
   * Cast Error Handler
   * Handles invalid ObjectId and type casting errors
   */
  static handleCastError(error, errorResponse) {
    errorResponse.error.message = `Invalid ${error.path}: ${error.value}`;
    errorResponse.error.type = "CastError";
    errorResponse.error.field = error.path;
    
    return errorResponse;
  }
  
  /**
   * MongoDB Error Handler
   * Handles database-specific errors
   */
  static handleMongoError(error, errorResponse) {
    if (error.code === 11000) {
      // Duplicate key error
      const duplicateField = Object.keys(error.keyValue)[0];
      errorResponse.error.message = `${duplicateField} already exists`;
      errorResponse.error.type = "DuplicateError";
      errorResponse.error.field = duplicateField;
    } else {
      errorResponse.error.message = "Database operation failed";
      errorResponse.error.type = "DatabaseError";
    }
    
    return errorResponse;
  }
  
  /**
   * Authentication Error Handler
   * Handles JWT and authentication-related errors
   */
  static handleAuthenticationError(error, errorResponse) {
    errorResponse.error.message = error.message || "Authentication failed";
    errorResponse.error.type = "AuthenticationError";
    
    return errorResponse;
  }
  
  /**
   * File Upload Error Handler
   * Handles multer file upload errors
   */
  static handleFileUploadError(error, errorResponse) {
    const fileErrorMessages = {
      'LIMIT_FILE_SIZE': 'File size too large',
      'LIMIT_FILE_COUNT': 'Too many files uploaded',
      'LIMIT_UNEXPECTED_FILE': 'Unexpected file field',
      'LIMIT_FIELD_KEY': 'Field name too long',
      'LIMIT_FIELD_VALUE': 'Field value too long',
      'LIMIT_FIELD_COUNT': 'Too many fields',
      'LIMIT_PART_COUNT': 'Too many parts'
    };
    
    errorResponse.error.message = fileErrorMessages[error.code] || "File upload failed";
    errorResponse.error.type = "FileUploadError";
    
    return errorResponse;
  }
  
  /**
   * Generic Error Handler
   * Handles unspecified error types
   */
  static handleGenericError(error, errorResponse) {
    errorResponse.error.type = error.name || "UnknownError";
    
    // Sanitize sensitive information in production
    if (process.env.NODE_ENV === 'production') {
      if (errorResponse.error.message.includes('password') || 
          errorResponse.error.message.includes('token')) {
        errorResponse.error.message = "Internal server error";
      }
    }
    
    return errorResponse;
  }
  
  /**
   * Error Logging System
   * Logs errors for monitoring and debugging
   */
  static logError(error, request) {
    // Don't log authentication errors (401) or validation errors (400) as application errors
    // These are expected user errors, not system issues
    const statusCode = ApplicationErrorProcessor.determineStatusCode(error);
    
    if (statusCode === 401 || statusCode === 400) {
      // Log authentication and validation errors at info level (less verbose)
      console.log(`${new Date().toISOString()} - ${statusCode} ${error.message} - ${request.method} ${request.originalUrl}`);
      return;
    }
    
    const logEntry = {
      timestamp: new Date().toISOString(),
      error: {
        message: error.message,
        name: error.name,
        stack: error.stack
      },
      request: {
        method: request.method,
        url: request.originalUrl,
        ip: request.ip,
        userAgent: request.get('User-Agent')
      },
      user: request.authenticatedUser || 'anonymous'
    };
    
    // Only log actual application errors (5xx status codes and unexpected errors)
    console.error('Application Error:', JSON.stringify(logEntry, null, 2));
  }
  
  /**
   * 404 Not Found Handler
   * Handles requests to non-existent routes
   */
  static handleNotFoundError = (request, response, next) => {
    const notFoundError = new Error(`Route ${request.originalUrl} not found`);
    notFoundError.status = 404;
    notFoundError.name = "NotFoundError";
    
    next(notFoundError);
  };
}

// Export error handling middleware
module.exports = {
  processApplicationError: ApplicationErrorProcessor.processApplicationError,
  handleNotFoundError: ApplicationErrorProcessor.handleNotFoundError
};
