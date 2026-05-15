const express = require('express');
const router = express.Router();
const Prescription = require('../models/Prescription');
const Product = require('../models/Product');
const { protect, authorize } = require('../middleware/auth');

// @route   POST /api/prescriptions
// @desc    Submit prescription questionnaire
// @access  Public/Private
router.post('/', async (req, res) => {
  try {
    const { questionnaire, guestEmail } = req.body;

    // Validate required fields
    if (!questionnaire || !questionnaire.age || !questionnaire.gender) {
      return res.status(400).json({
        success: false,
        message: 'Please provide age and gender'
      });
    }

    // Generate recommendations based on health concerns
    const recommendations = await generateRecommendations(questionnaire);

    // Create prescription
    const prescription = await Prescription.create({
      user: req.user ? req.user.id : undefined,
      guestEmail: !req.user ? guestEmail : undefined,
      questionnaire,
      recommendations,
      generalAdvice: generateGeneralAdvice(questionnaire),
      status: 'completed'
    });

    res.status(201).json({
      success: true,
      message: 'Prescription generated successfully',
      prescription
    });
  } catch (error) {
    console.error('Error creating prescription:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating prescription',
      error: error.message
    });
  }
});

// Helper function to generate recommendations
async function generateRecommendations(questionnaire) {
  const recommendations = [];
  const { healthConcerns, age, lifestyle } = questionnaire;

  // Map health concerns to product categories and specific herbs
  const concernMapping = {
    'digestive-issues': {
      category: 'digestive-health',
      keywords: ['ginger', 'peppermint', 'turmeric', 'fennel'],
      priority: 'high'
    },
    'immune-system': {
      category: 'immune-boost',
      keywords: ['moringa', 'garlic', 'elderberry', 'echinacea'],
      priority: 'high'
    },
    'skin-problems': {
      category: 'skin-care',
      keywords: ['neem', 'aloe vera', 'tea tree', 'shea butter'],
      priority: 'medium'
    },
    'stress-anxiety': {
      category: 'general-wellness',
      keywords: ['chamomile', 'lavender', 'ashwagandha', 'lemon balm'],
      priority: 'medium'
    },
    'sleep-disorders': {
      category: 'general-wellness',
      keywords: ['valerian', 'passionflower', 'chamomile'],
      priority: 'medium'
    },
    'joint-pain': {
      category: 'general-wellness',
      keywords: ['turmeric', 'ginger', 'boswellia'],
      priority: 'high'
    },
    'energy-levels': {
      category: 'immune-boost',
      keywords: ['ginseng', 'moringa', 'maca'],
      priority: 'medium'
    }
  };

  // Find relevant products for each health concern
  for (const concern of healthConcerns) {
    if (concernMapping[concern]) {
      const mapping = concernMapping[concern];
      
      // Search for products matching the category or keywords
      const products = await Product.find({
        $or: [
          { category: mapping.category },
          { tags: { $in: mapping.keywords } },
          { name: { $regex: mapping.keywords.join('|'), $options: 'i' } }
        ],
        active: true,
        stock: { $gt: 0 }
      }).limit(3);

      // Add recommendations
      products.forEach(product => {
        recommendations.push({
          product: product._id,
          reason: `Recommended for ${concern.replace(/-/g, ' ')}`,
          dosage: getDosageRecommendation(concern, age),
          duration: '2-4 weeks, or as needed',
          precautions: getPrecautions(concern),
          priority: mapping.priority
        });
      });
    }
  }

  return recommendations;
}

// Helper function for dosage recommendations
function getDosageRecommendation(concern, age) {
  const baseRecommendations = {
    'digestive-issues': 'Take 1-2 teaspoons with warm water after meals, 2-3 times daily',
    'immune-system': 'Take 1 teaspoon daily, preferably in the morning',
    'skin-problems': 'Apply topically 2-3 times daily, or as directed',
    'stress-anxiety': 'Take 1 cup of tea 2-3 times daily, especially before bedtime',
    'sleep-disorders': 'Take 1 cup 30 minutes before bedtime',
    'joint-pain': 'Take 1-2 teaspoons with warm water, 2 times daily',
    'energy-levels': 'Take 1 teaspoon in the morning with breakfast'
  };

  let dosage = baseRecommendations[concern] || 'Follow product instructions';
  
  // Adjust for age
  if (age < 18) {
    dosage += '. Note: Reduce dosage by half for minors';
  } else if (age > 65) {
    dosage += '. Note: Start with lower dosage and increase gradually';
  }

  return dosage;
}

// Helper function for precautions
function getPrecautions(concern) {
  const precautionsMap = {
    'digestive-issues': 'Consult a doctor if symptoms persist for more than a week',
    'immune-system': 'Not recommended during pregnancy without medical advice',
    'skin-problems': 'Discontinue use if irritation occurs. Patch test before full application',
    'stress-anxiety': 'May cause drowsiness. Avoid driving after consumption',
    'sleep-disorders': 'Do not combine with sedative medications',
    'joint-pain': 'Consult doctor if you have bleeding disorders',
    'energy-levels': 'Avoid taking late in the day. May interfere with sleep'
  };

  return precautionsMap[concern] || 'Consult healthcare provider if you have existing medical conditions';
}

// Helper function for general advice
function generateGeneralAdvice(questionnaire) {
  let advice = [];

  // Lifestyle advice
  if (questionnaire.lifestyle) {
    if (questionnaire.lifestyle.exercise === 'sedentary') {
      advice.push('Consider incorporating light exercise like walking for 30 minutes daily');
    }
    if (questionnaire.lifestyle.sleepHours < 6) {
      advice.push('Aim for 7-9 hours of sleep per night for optimal health');
    }
    if (questionnaire.lifestyle.diet === 'other') {
      advice.push('Maintain a balanced diet rich in fruits, vegetables, and whole grains');
    }
  }

  // General herbal advice
  advice.push('Stay hydrated by drinking at least 8 glasses of water daily');
  advice.push('Give herbs time to work - natural remedies typically take 2-4 weeks to show full benefits');
  advice.push('Keep a health journal to track your progress and any reactions');

  return advice.join('. ') + '.';
}

// @route   GET /api/prescriptions/my-prescriptions
// @desc    Get user's prescriptions
// @access  Private
router.get('/my-prescriptions', protect, async (req, res) => {
  try {
    const prescriptions = await Prescription.find({ user: req.user.id })
      .populate('recommendations.product', 'name images price')
      .sort('-createdAt');

    res.json({
      success: true,
      count: prescriptions.length,
      prescriptions
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching prescriptions',
      error: error.message
    });
  }
});

// @route   GET /api/prescriptions/:id
// @desc    Get single prescription
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id)
      .populate('recommendations.product', 'name images price description');

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    // Check authorization
    if (prescription.user && prescription.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this prescription'
      });
    }

    res.json({
      success: true,
      prescription
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching prescription',
      error: error.message
    });
  }
});

module.exports = router;
