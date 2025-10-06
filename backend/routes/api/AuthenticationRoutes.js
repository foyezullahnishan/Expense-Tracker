/*
 * Authentication API Routes
 * Defines all authentication-related endpoints for user account management
 * in the financial tracking application with comprehensive security measures.
 */

const express = require("express");
const authenticationController = require("../../controllers/auth/AuthenticationHandler");
const { verifyAuthentication } = require("../../middlewares/security/AuthenticationGuard");

// Initialize Express Router for authentication routes
const authenticationRouter = express.Router();

/**
 * Authentication Route Definitions
 * All routes follow RESTful API conventions with consistent response formats
 */


/**
 * User Registration Endpoint
 * POST /api/v1/auth/register
 * Creates a new user account with encrypted password
 */
authenticationRouter.post(
  "/api/v1/users/register", 
  authenticationController.createNewAccount
);

// Frontend compatible route
authenticationRouter.post(
  "/users/register", 
  authenticationController.createNewAccount
);

/**
 * User Login Endpoint
 * POST /api/v1/auth/login
 * Authenticates user credentials and returns JWT token
 */
authenticationRouter.post(
  "/api/v1/users/login", 
  authenticationController.authenticateUser
);

// Frontend compatible route
authenticationRouter.post(
  "/users/login", 
  authenticationController.authenticateUser
);

// ====================
// PROTECTED ROUTES (Authentication required)
// ====================

/**
 * User Profile Retrieval Endpoint
 * GET /api/v1/auth/profile
 * Returns authenticated user's profile information
 * Requires: Valid JWT token in Authorization header
 */
authenticationRouter.get(
  "/api/v1/users/profile",
  verifyAuthentication,
  authenticationController.getUserProfile
);

// Frontend compatible route
authenticationRouter.get(
  "/users/profile",
  verifyAuthentication,
  authenticationController.getUserProfile
);

/**
 * Password Update Endpoint
 * PUT /api/v1/auth/change-password
 * Updates authenticated user's password with new encrypted value
 * Requires: Valid JWT token in Authorization header
 */
authenticationRouter.put(
  "/api/v1/users/change-password",
  verifyAuthentication,
  authenticationController.updateAccountCredentials
);

// Frontend compatible route
authenticationRouter.put(
  "/users/change-password",
  verifyAuthentication,
  authenticationController.updateAccountCredentials
);

/**
 * Profile Update Endpoint
 * PUT /api/v1/auth/update-profile
 * Updates authenticated user's profile information (name, email)
 * Requires: Valid JWT token in Authorization header
 */
authenticationRouter.put(
  "/api/v1/users/update-profile",
  verifyAuthentication,
  authenticationController.modifyUserProfile
);

// Frontend compatible route
authenticationRouter.put(
  "/users/update-profile",
  verifyAuthentication,
  authenticationController.modifyUserProfile
);

// ====================
// ROUTE DOCUMENTATION
// ====================

/**
 * Authentication API Endpoints Summary:
 * 
 * PUBLIC ENDPOINTS:
 * - POST /api/v1/users/register    - Create new user account
 * - POST /api/v1/users/login       - Authenticate user
 * 
 * PROTECTED ENDPOINTS (Require Authentication):
 * - GET  /api/v1/users/profile           - Get user profile
 * - PUT  /api/v1/users/change-password   - Update password
 * - PUT  /api/v1/users/update-profile    - Update profile
 * 
 * Authentication Method:
 * - Bearer Token in Authorization header
 * - Format: "Authorization: Bearer <jwt-token>"
 * 
 * Response Format:
 * - Success: { success: true, message: "...", data: {...} }
 * - Error: { success: false, error: { message: "...", ... } }
 */

// Export authentication router
module.exports = authenticationRouter;
