const mongoose = require('mongoose');

const prescriptionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  guestEmail: String,
  questionnaire: {
    age: {
      type: Number,
      required: true,
      min: 1,
      max: 120
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other'],
      required: true
    },
    healthConcerns: [{
      type: String,
      enum: [
        'digestive-issues',
        'immune-system',
        'skin-problems',
        'stress-anxiety',
        'sleep-disorders',
        'joint-pain',
        'respiratory-issues',
        'weight-management',
        'energy-levels',
        'blood-pressure',
        'diabetes',
        'heart-health',
        'liver-health',
        'kidney-health',
        'other'
      ]
    }],
    symptoms: {
      type: String,
      maxlength: [1000, 'Symptoms description cannot exceed 1000 characters']
    },
    currentMedications: {
      type: String,
      maxlength: [500, 'Medications description cannot exceed 500 characters']
    },
    allergies: {
      type: String,
      maxlength: [500, 'Allergies description cannot exceed 500 characters']
    },
    lifestyle: {
      diet: {
        type: String,
        enum: ['balanced', 'vegetarian', 'vegan', 'high-protein', 'other']
      },
      exercise: {
        type: String,
        enum: ['sedentary', 'light', 'moderate', 'active', 'very-active']
      },
      sleepHours: {
        type: Number,
        min: 0,
        max: 24
      }
    },
    chronicConditions: [{
      type: String
    }],
    preferredFormats: [{
      type: String,
      enum: ['tea', 'powder', 'capsule', 'tincture', 'fresh-herb', 'dried-herb']
    }]
  },
  recommendations: [{
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product'
    },
    reason: String,
    dosage: String,
    duration: String,
    precautions: String,
    priority: {
      type: String,
      enum: ['high', 'medium', 'low'],
      default: 'medium'
    }
  }],
  generalAdvice: String,
  disclaimer: {
    type: String,
    default: 'This recommendation is based on traditional herbal knowledge and should not replace professional medical advice. Please consult with a healthcare provider before starting any new herbal regimen.'
  },
  status: {
    type: String,
    enum: ['pending', 'reviewed', 'completed'],
    default: 'pending'
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: Date,
  createdAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Index for user lookups
prescriptionSchema.index({ user: 1, createdAt: -1 });
prescriptionSchema.index({ guestEmail: 1, createdAt: -1 });

module.exports = mongoose.model('Prescription', prescriptionSchema);
