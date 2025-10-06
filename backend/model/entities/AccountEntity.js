/*
 * Account Entity Schema
 * Database model definition for user account management in the expense tracking system.
 * Implements secure user credential storage with authentication capabilities.
 */

const { Schema, model } = require("mongoose");

// Account schema configuration with enhanced security features
const accountEntitySchema = new Schema({
  // Unique identifier for user display and system recognition  
  displayName: {
    type: String,
    required: [true, "Display name is required for account creation"],
    unique: true,
    trim: true,
    minlength: [3, "Display name must be at least 3 characters long"],
    maxlength: [30, "Display name cannot exceed 30 characters"]
  },
  
  // Primary communication and authentication identifier
  emailAddress: {
    type: String,
    required: [true, "Email address is mandatory for registration"],
    unique: true,
    trim: true,
    lowercase: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, "Please enter a valid email address"]
  },
  
  // Encrypted password for secure authentication
  hashedCredential: {
    type: String,
    required: [true, "Password credential is required"],
    minlength: [6, "Password must be at least 6 characters long"]
  }
}, {
  timestamps: true,
  collection: 'user_accounts',
  toJSON: {
    transform: function(doc, ret) {
      delete ret.hashedCredential;
      delete ret.__v;
      return ret;
    }
  }
});

// Create and export the Account model
const AccountEntity = model("AccountEntity", accountEntitySchema);

module.exports = AccountEntity;
