/*
 * Authentication Handler Module - Financial Tracking System
 */

const asyncHandler = require("express-async-handler");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const AccountEntity = require("../../model/entities/AccountEntity");

// Security Configuration Constants
// These constants ensure consistent security parameters across the authentication system
const JWT_SECRET = "FinancialTracker_SecureKey_2025_ExpenseManagement_Auth_foyez_ullah_nishan";
const JWT_EXPIRY = "30d";           // Token validity period - 30 days for user convenience
const SALT_ROUNDS = 10;             // bcrypt salt rounds - balance between security and performance

/**
 * AuthenticationHandler Class
 */
class AuthenticationHandler {
  
  /**
   * User Account Registration Handler
   */
  static createNewAccount = asyncHandler(async (request, response) => {

    const { 
      displayName, emailAddress, hashedCredential,
      username, email, password 
    } = request.body;
    
    const userDisplayName = displayName || username;
    const userEmailAddress = emailAddress || email;
    const userCredential = hashedCredential || password;
    
    // Input validation
    if (!userDisplayName || !userEmailAddress || !userCredential) {
      const validationError = new Error("All registration fields are mandatory");
      validationError.status = 400;
      throw validationError;
    }
    
    // Check for existing user with same email
    const existingAccount = await AccountEntity.findOne({ emailAddress: userEmailAddress });
    if (existingAccount) {
      const duplicateError = new Error("Account with this email already exists");
      duplicateError.status = 409;
      throw duplicateError;
    }
    
    // Generate salt and hash password
    const saltValue = await bcrypt.genSalt(SALT_ROUNDS);
    const encryptedPassword = await bcrypt.hash(userCredential, saltValue);
    
    // Create new account entity
    const newAccountData = {
      emailAddress: userEmailAddress,
      displayName: userDisplayName,
      hashedCredential: encryptedPassword
    };
    
    const createdAccount = await AccountEntity.create(newAccountData);
    
    // Return account data without sensitive information
    response.status(201).json({
      success: true,
      message: "Account created successfully",
      accountData: {
        displayName: createdAccount.displayName,
        emailAddress: createdAccount.emailAddress,
        accountId: createdAccount._id
      }
    });
  });

  /**
   * User Authentication Handler
   * Processes login requests and generates JWT tokens for valid credentials
   */
  static authenticateUser = asyncHandler(async (request, response) => {
    
    const { 
      emailAddress, hashedCredential,
      email, password 
    } = request.body;
    
    const userEmailAddress = emailAddress || email;
    const userCredential = hashedCredential || password;
    
    // Find user account by email
    const userAccount = await AccountEntity.findOne({ emailAddress: userEmailAddress });
    if (!userAccount) {
      const authError = new Error("Authentication failed - invalid credentials");
      authError.status = 401;
      throw authError;
    }
    
    // Verify password
    const isPasswordValid = await bcrypt.compare(userCredential, userAccount.hashedCredential);
    if (!isPasswordValid) {
      const authError = new Error("Authentication failed - invalid credentials");
      authError.status = 401;
      throw authError;
    }
    
    // Generate authentication token
    const authToken = jwt.sign(
      { accountId: userAccount._id }, 
      JWT_SECRET, 
      { expiresIn: JWT_EXPIRY }
    );
    
    // Send successful authentication response
    response.json({
      success: true,
      message: "Authentication successful",
      authToken,
      userProfile: {
        accountId: userAccount._id,
        emailAddress: userAccount.emailAddress,
        displayName: userAccount.displayName
      }
    });
  });

  /**
   * Profile Information Handler
   * Retrieves authenticated user's account information
   */
  static getUserProfile = asyncHandler(async (request, response) => {
    const authenticatedUserId = request.authenticatedUser;
    
    const userAccount = await AccountEntity.findById(authenticatedUserId);
    if (!userAccount) {
      const notFoundError = new Error("User account not found");
      notFoundError.status = 404;
      throw notFoundError;
    }
    
    response.json({
      success: true,
      userProfile: {
        displayName: userAccount.displayName,
        emailAddress: userAccount.emailAddress
      }
    });
  });

  /**
   * Password Update Handler
   * Updates the authenticated user's password with proper security measures
   */
  static updateAccountCredentials = asyncHandler(async (request, response) => {
    const { newPassword } = request.body;
    const authenticatedUserId = request.authenticatedUser;
    
    if (!newPassword) {
      const validationError = new Error("New password is required");
      validationError.status = 400;
      throw validationError;
    }
    
    // Locate user account
    const userAccount = await AccountEntity.findById(authenticatedUserId);
    if (!userAccount) {
      const notFoundError = new Error("User account not found");
      notFoundError.status = 404;
      throw notFoundError;
    }
    
    // Hash new password
    const saltValue = await bcrypt.genSalt(SALT_ROUNDS);
    const newHashedPassword = await bcrypt.hash(newPassword, saltValue);
    
    // Update password in database
    await AccountEntity.findByIdAndUpdate(
      authenticatedUserId,
      { hashedCredential: newHashedPassword },
      { new: true }
    );
    
    response.json({
      success: true,
      message: "Account credentials updated successfully"
    });
  });

  /**
   * Profile Update Handler
   */
  static modifyUserProfile = asyncHandler(async (request, response) => {
    const { emailAddress, displayName } = request.body;
    const authenticatedUserId = request.authenticatedUser;
    
    // Prepare update data
    const updateData = {};
    if (displayName) updateData.displayName = displayName;
    if (emailAddress) updateData.emailAddress = emailAddress;
    
    // Update user profile
    const updatedAccount = await AccountEntity.findByIdAndUpdate(
      authenticatedUserId,
      updateData,
      { 
        new: true,
        runValidators: true
      }
    );
    
    if (!updatedAccount) {
      const notFoundError = new Error("User account not found");
      notFoundError.status = 404;
      throw notFoundError;
    }
    
    response.json({
      success: true,
      message: "Profile updated successfully",
      updatedProfile: {
        displayName: updatedAccount.displayName,
        emailAddress: updatedAccount.emailAddress
      }
    });
  });
}

// Export authentication handler methods
module.exports = {
  createNewAccount: AuthenticationHandler.createNewAccount,
  authenticateUser: AuthenticationHandler.authenticateUser,
  getUserProfile: AuthenticationHandler.getUserProfile,
  updateAccountCredentials: AuthenticationHandler.updateAccountCredentials,
  modifyUserProfile: AuthenticationHandler.modifyUserProfile
};
