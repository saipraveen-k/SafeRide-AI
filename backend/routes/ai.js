const express = require('express');
const multer = require('multer');
const path = require('path');
const Request = require('../models/Request');
const { protect } = require('../middleware/auth');
const diagnosis = require('../services/vehicleDiagnosis');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: function (req, file, cb) {
    const allowedTypes = /jpeg|jpg|png|gif|mp3|wav|m4a/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image and audio files are allowed'));
    }
  }
});

const uploadPath = (filename) => path.join(process.cwd(), 'uploads', filename);

// All routes are protected
router.use(protect);

// @desc    Report whether diagnosis is configured on this deployment
// @route   GET /api/ai/status
// @access  Private
router.get('/status', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      diagnosisConfigured: diagnosis.isConfigured(),
      message: diagnosis.isConfigured()
        ? 'Photo and engine-sound diagnosis is available.'
        : 'Photo and engine-sound diagnosis is not configured on this server. '
          + 'Requests can still be submitted and matched with providers.'
    }
  });
});

// @desc    Combined analysis (image + audio)
// @route   POST /api/ai/analyze
// @access  Private
router.post('/analyze', upload.fields([
  { name: 'image', maxCount: 1 },
  { name: 'audio', maxCount: 1 }
]), async (req, res) => {
  try {
    const files = req.files || {};

    if (!files.image && !files.audio) {
      return res.status(400).json({
        success: false,
        message: 'At least one file (image or audio) is required'
      });
    }

    const results = {};

    if (files.image && files.image[0]) {
      results.image = await diagnosis.analyzeImage(uploadPath(files.image[0].filename));
    }

    if (files.audio && files.audio[0]) {
      results.audio = await diagnosis.analyzeAudio(uploadPath(files.audio[0].filename));
    }

    // If nothing could actually be analysed, say so plainly rather than
    // returning an empty-looking success.
    const anyAvailable = Object.values(results).some((result) => result.available);

    res.status(anyAvailable ? 200 : 503).json({
      success: anyAvailable,
      message: anyAvailable
        ? 'Analysis completed'
        : 'Diagnosis is unavailable. Your files were uploaded and you can still request help.',
      data: {
        analysis: results,
        files: {
          image: files.image ? `/uploads/${files.image[0].filename}` : null,
          audio: files.audio ? `/uploads/${files.audio[0].filename}` : null
        }
      }
    });
  } catch (error) {
    console.error('Combined analysis error:', error);
    res.status(500).json({
      success: false,
      message: 'Error performing analysis'
    });
  }
});

// @desc    Analyze image for vehicle issues
// @route   POST /api/ai/analyze-image
// @access  Private
router.post('/analyze-image', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Image file is required'
      });
    }

    const analysis = await diagnosis.analyzeImage(uploadPath(req.file.filename));

    res.status(analysis.available ? 200 : 503).json({
      success: analysis.available,
      message: analysis.available ? 'Image analysis completed' : analysis.reason,
      data: {
        imageUrl: `/uploads/${req.file.filename}`,
        analysis
      }
    });
  } catch (error) {
    console.error('Image analysis error:', error);
    res.status(500).json({
      success: false,
      message: 'Error analyzing image'
    });
  }
});

// @desc    Analyze audio for engine issues
// @route   POST /api/ai/analyze-audio
// @access  Private
router.post('/analyze-audio', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Audio file is required'
      });
    }

    const analysis = await diagnosis.analyzeAudio(uploadPath(req.file.filename));

    res.status(analysis.available ? 200 : 503).json({
      success: analysis.available,
      message: analysis.available ? 'Audio analysis completed' : analysis.reason,
      data: {
        audioUrl: `/uploads/${req.file.filename}`,
        analysis
      }
    });
  } catch (error) {
    console.error('Audio analysis error:', error);
    res.status(500).json({
      success: false,
      message: 'Error analyzing audio'
    });
  }
});

// @desc    Score breakdown risk from vehicle data (rule-based, not a model)
// @route   POST /api/ai/predict-risk
// @access  Private
router.post('/predict-risk', async (req, res) => {
  try {
    const {
      fuelLevel,
      lastServiceDate,
      mileage,
      vehicleAge,
      issueHistory
    } = req.body;

    // Validation
    if (fuelLevel === undefined || !lastServiceDate) {
      return res.status(400).json({
        success: false,
        message: 'Fuel level and last service date are required'
      });
    }

    const prediction = scoreRisk({
      fuelLevel,
      lastServiceDate,
      mileage,
      vehicleAge,
      issueHistory
    });

    res.status(200).json({
      success: true,
      message: 'Risk score calculated',
      data: prediction
    });
  } catch (error) {
    console.error('Risk scoring error:', error);
    res.status(500).json({
      success: false,
      message: 'Error scoring risk'
    });
  }
});

// @desc    Run diagnosis on the files already attached to a request
// @route   POST /api/ai/process-request/:requestId
// @access  Private
router.post('/process-request/:requestId', async (req, res) => {
  try {
    const request = await Request.findById(req.params.requestId);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Request not found'
      });
    }

    // Only process pending requests
    if (request.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Can only process pending requests'
      });
    }

    const aiDetection = {};

    if (request.images && request.images.length > 0) {
      const filename = path.basename(request.images[0].url);
      const analysis = await diagnosis.analyzeImage(uploadPath(filename));
      if (analysis.available) {
        aiDetection.imageAnalysis = {
          detected: analysis.detected,
          issues: analysis.issues,
          confidence: analysis.confidence,
          rationale: analysis.rationale
        };
      }
    }

    if (request.audioFile) {
      const filename = path.basename(request.audioFile.url);
      const analysis = await diagnosis.analyzeAudio(uploadPath(filename));
      if (analysis.available) {
        aiDetection.audioAnalysis = {
          detected: analysis.detected,
          engineStatus: analysis.engineStatus,
          confidence: analysis.confidence,
          rationale: analysis.rationale
        };
      }
    }

    if (Object.keys(aiDetection).length === 0) {
      return res.status(503).json({
        success: false,
        message: 'Diagnosis is unavailable, so the request was left unchanged.'
      });
    }

    // Only fields that were actually analysed are written; nothing is filled in
    // with defaults that would read as a real result.
    request.aiDetection = { ...request.aiDetection, ...aiDetection };
    await request.save();

    res.status(200).json({
      success: true,
      message: 'Diagnosis completed',
      data: {
        request
      }
    });
  } catch (error) {
    console.error('Process request error:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing analysis'
    });
  }
});

/**
 * Score breakdown risk from vehicle data.
 *
 * This is a transparent rule-based scorer with hand-set weights, not a
 * trained model. It is deterministic: the same inputs always give the same
 * score, and every point added is tied to a stated reason.
 */
function scoreRisk(params) {
  const { fuelLevel, lastServiceDate, mileage, vehicleAge, issueHistory } = params;

  let riskScore = 0;
  const recommendations = [];

  // Fuel level
  if (fuelLevel < 20) {
    riskScore += 30;
    recommendations.push('Refuel soon - low fuel detected');
  } else if (fuelLevel < 40) {
    riskScore += 15;
    recommendations.push('Monitor fuel level');
  }

  // Time since last service
  const daysSinceService = Math.floor((Date.now() - new Date(lastServiceDate)) / (1000 * 60 * 60 * 24));
  if (daysSinceService > 180) {
    riskScore += 25;
    recommendations.push('Schedule maintenance - overdue service');
  } else if (daysSinceService > 90) {
    riskScore += 10;
    recommendations.push('Consider routine maintenance check');
  }

  // Mileage
  if (mileage > 100000) {
    riskScore += 20;
    recommendations.push('High mileage detected - increased breakdown risk');
  } else if (mileage > 75000) {
    riskScore += 10;
    recommendations.push('Monitor vehicle performance');
  }

  // Vehicle age
  if (vehicleAge > 10) {
    riskScore += 15;
    recommendations.push('Older vehicle - regular inspection recommended');
  } else if (vehicleAge > 5) {
    riskScore += 5;
  }

  // Issue history
  if (issueHistory && issueHistory.length > 0) {
    riskScore += Math.min(issueHistory.length * 5, 20);
    recommendations.push('Monitor recurring issues');
  }

  let riskLevel = 'low';
  if (riskScore >= 60) {
    riskLevel = 'high';
  } else if (riskScore >= 30) {
    riskLevel = 'medium';
  }

  if (recommendations.length === 0) {
    recommendations.push('No elevated risk factors found in the data provided');
  }

  return {
    method: 'rule-based',
    riskLevel,
    riskScore,
    recommendations,
    factors: {
      fuelLevel: fuelLevel < 40 ? 'elevated' : 'normal',
      serviceStatus: daysSinceService > 90 ? 'attention needed' : 'good',
      mileage: mileage > 75000 ? 'high' : 'normal',
      vehicleAge: vehicleAge > 5 ? 'older' : 'modern'
    }
  };
}

module.exports = router;
module.exports.scoreRisk = scoreRisk;
