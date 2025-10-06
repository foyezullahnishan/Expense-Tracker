/*
 * JWT Authentication Guard Middleware
 * Provides secure token-based authentication verification for protected routes
 * in the financial tracking application with enhanced error handling.
 */

const jwt = require("jsonwebtoken");

// Security configuration constants
const JWT_SECRET_KEY = "FinancialTracker_SecureKey_2025_ExpenseManagement_Auth_foyez_ullah_nishan";
const TOKEN_EXPIRED_MESSAGE = "Authentication token has expired, please login again";
const TOKEN_INVALID_MESSAGE = "Invalid authentication token provided";
const TOKEN_MISSING_MESSAGE = "Authentication token is required for this operation";

/**
 * Authentication Guard Class
 * Handles JWT token verification and user authentication state management
 */
class AuthenticationGuard {
  
  /**
   * Token Verification Method
   * Validates JWT token and extracts user information
   */
  static verifyAuthenticationToken = async (request, response, next) => {
    try {
      // Extract authorization header
      const authorizationHeader = request.headers?.authorization;
      
      if (!authorizationHeader) {
        return AuthenticationGuard.handleAuthenticationFailure(
          TOKEN_MISSING_MESSAGE,
          401,
          next
        );
      }
      
      // Parse Bearer token format
      const tokenComponents = authorizationHeader.split(" ");
      if (tokenComponents[0] !== "Bearer" || !tokenComponents[1]) {
        return AuthenticationGuard.handleAuthenticationFailure(
          "Invalid token format. Expected: Bearer <token>",
          401,
          next
        );
      }
      
      const authenticationToken = tokenComponents[1];
      
      // Verify token using promisified approach
      const decodedPayload = await AuthenticationGuard.validateJWTToken(authenticationToken);
      
      if (!decodedPayload) {
        return AuthenticationGuard.handleAuthenticationFailure(
          TOKEN_INVALID_MESSAGE,
          401,
          next
        );
      }
      
      // Attach authenticated user information to request
      request.authenticatedUser = decodedPayload.accountId || decodedPayload.id;
      request.tokenPayload = decodedPayload;
      
      // Proceed to next middleware/route handler
      next();
      
    } catch (error) {
      AuthenticationGuard.handleAuthenticationFailure(
        error.message || TOKEN_INVALID_MESSAGE,
        401,
        next
      );
    }
  };
  
  /**
   * JWT Token Validation Helper
   * Promisified JWT verification with comprehensive error handling
   */
  static validateJWTToken(token) {
    return new Promise((resolve, reject) => {
      jwt.verify(token, JWT_SECRET_KEY, (verificationError, decodedToken) => {
        if (verificationError) {
          // Handle specific JWT errors
          if (verificationError.name === 'TokenExpiredError') {
            reject(new Error(TOKEN_EXPIRED_MESSAGE));
          } else if (verificationError.name === 'JsonWebTokenError') {
            reject(new Error(TOKEN_INVALID_MESSAGE));
          } else if (verificationError.name === 'NotBeforeError') {
            reject(new Error("Token is not active yet"));
          } else {
            reject(new Error(TOKEN_INVALID_MESSAGE));
          }
        } else {
          resolve(decodedToken);
        }
      });
    });
  }
  
  /**
   * Authentication Failure Handler
   * Standardized error response for authentication failures
   */
  static handleAuthenticationFailure(message, statusCode, next) {
    const authenticationError = new Error(message);
    authenticationError.status = statusCode;
    authenticationError.name = "AuthenticationError";
    next(authenticationError);
  }
  
  /**
   * Optional Authentication Middleware
   * Allows routes to be accessible with or without authentication
   */
  static optionalAuthentication = async (request, response, next) => {
    const authorizationHeader = request.headers?.authorization;
    
    if (!authorizationHeader) {
      // No token provided, continue without authentication
      request.authenticatedUser = null;
      return next();
    }
    
    try {
      const tokenComponents = authorizationHeader.split(" ");
      if (tokenComponents[0] === "Bearer" && tokenComponents[1]) {
        const authenticationToken = tokenComponents[1];
        const decodedPayload = await AuthenticationGuard.validateJWTToken(authenticationToken);
        
        request.authenticatedUser = decodedPayload.accountId || decodedPayload.id;
        request.tokenPayload = decodedPayload;
      }
    } catch (error) {
      // Token is invalid, but we don't fail - just continue without auth
      request.authenticatedUser = null;
    }
    
    next();
  };
  
  /**
   * Role-based Access Control (Future Enhancement)
   * Placeholder for role-based authorization
   */
  static requireRole(requiredRole) {
    return (request, response, next) => {
      const userRole = request.tokenPayload?.role;
      
      if (!userRole || userRole !== requiredRole) {
        return AuthenticationGuard.handleAuthenticationFailure(
          "Insufficient privileges for this operation",
          403,
          next
        );
      }
      
      next();
    };
  }
}

// Export middleware functions
module.exports = {
  verifyAuthentication: AuthenticationGuard.verifyAuthenticationToken,
  optionalAuthentication: AuthenticationGuard.optionalAuthentication,
  requireRole: AuthenticationGuard.requireRole
};
