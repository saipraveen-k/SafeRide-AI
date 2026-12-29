# DriveGuardian – Smart Roadside Assistance System

<div align="center">

![DriveGuardian Logo](https://img.shields.io/badge/DriveGuardian-AI%20Powered-blue?style=for-the-badge&logo=shield)

![Demo](docs/demo.gif)

**AI-powered roadside assistance platform with real-time provider matching**

[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node.js-18+-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/react-18+-blue.svg)](https://reactjs.org/)
[![MongoDB](https://img.shields.io/badge/mongodb-6+-green.svg)](https://www.mongodb.com/)

[Documentation](#documentation) • [Report a bug](https://github.com/saipraveen-k/SafeRide-AI/issues)

</div>

## 🚀 Overview

DriveGuardian is a roadside assistance platform that connects stranded drivers with nearby service providers in real time. It can also send an uploaded photo or engine recording to a vision/audio model and show what the model reports, alongside a rule-based breakdown-risk score. The workflow is **Predict → Detect → Act**.

> **On the diagnosis feature:** it is a convenience, not a mechanic. The model's output is shown with its confidence and its stated reason so a person can judge it. If no model is configured, or a call fails, the app says diagnosis is unavailable rather than showing a guess, and the user continues without it.

### ✨ Key Features

- **🧠 Photo and engine-sound diagnosis**: a vision/audio model reads an uploaded photo or engine recording and reports what it finds, with a confidence score and a one-line reason. Optional: set `GEMINI_API_KEY` to turn it on. Without a key the feature reports that it is unavailable, and the rest of the platform works as normal
- **📍 Real-Time Tracking**: Live provider location tracking and ETA updates
- **📱 Multi-Platform**: Responsive web app for users, providers, and administrators
- **🔔 Smart Notifications**: Real-time alerts and status updates via Socket.io
- **🗺️ Map Integration**: Location-based provider matching and navigation
- **⚡ Emergency SOS**: One-tap emergency assistance with priority routing
- **📊 Analytics Dashboard**: Comprehensive insights for platform management
- **👥 Role-Based Access**: Separate interfaces for users, providers, and admins

---

## 🏗️ Architecture

### System Design

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   React Frontend │◄──►│   Node.js API   │◄──►│   MongoDB       │
│                 │    │                 │    │                 │
│ - User Dashboard │    │ - REST APIs     │    │ - Users         │
│ - Provider App  │    │ - Socket.io     │    │ - Requests      │
│ - Admin Panel   │    │ - File Upload   │    │ - Notifications │
│ - AI Features   │    │ - AI Services   │    │ - Analytics     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Socket.io     │    │   Google Maps   │    │   Cloud Storage │
│                 │    │                 │    │                 │
│ - Real-time     │    │ - Geocoding     │    │ - Image Files   │
│ - Notifications │    │ - Directions   │    │ - Audio Files   │
│ - Location      │    │ - Maps Display  │    │ - File CDN      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### Technology Stack

#### Frontend
- **React 18+** with Vite for fast development
- **Tailwind CSS** for modern, responsive styling
- **React Router** for navigation
- **Axios** for API communication
- **Socket.io Client** for real-time features
- **Lucide React** for beautiful icons

#### Backend
- **Node.js 18+** with Express.js
- **MongoDB** with Mongoose ODM
- **Socket.io** for real-time communication
- **Multer** for file uploads
- **JWT** for authentication
- **bcryptjs** for password hashing

#### External Services
- **Google Maps API** for location services
- **Cloudinary/Firebase Storage** for file storage
- **Gemini API** for photo and engine-sound diagnosis (optional; see `GEMINI_API_KEY`)

---

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm
- MongoDB 6.0+
- Google Maps API key (optional for full functionality)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/saipraveen-k/SafeRide-AI.git
   cd SafeRide-AI
   ```

2. **Install dependencies**
   ```bash
   # Backend dependencies
   cd backend
   npm install

   # Frontend dependencies
   cd ../frontend
   npm install
   ```

3. **Environment Setup**
   ```bash
   # Backend environment
   cd backend
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Start MongoDB**
   ```bash
   # Using MongoDB Atlas (recommended)
   # Update MONGODB_URI in .env

   # Or local MongoDB
   mongod
   ```

5. **Run the application**
   ```bash
   # Start backend server
   cd backend
   npm run dev

   # Start frontend (in another terminal)
   cd frontend
   npm run dev
   ```

6. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000

### Environment Variables

Create a `.env` file in the backend directory:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Database
MONGODB_URI=mongodb://localhost:27017/driveguardian

# Authentication
JWT_SECRET=your_super_secret_jwt_key_here

# External APIs
GOOGLE_MAPS_API_KEY=your_google_maps_api_key
FRONTEND_URL=http://localhost:3000

# File Upload
MAX_FILE_SIZE=5000000
UPLOAD_PATH=uploads/
```

---

## 📱 Features Deep Dive

### 🔮 Breakdown risk score

A transparent rule-based scorer (not a trained model) turns vehicle data into a risk level. The same inputs always give the same score, and every point added is tied to a stated reason:

```javascript
// Risk factors considered:
- Fuel level (< 20% = high risk)
- Days since last service (> 180 days = elevated risk)
- Mileage (> 100k miles = increased risk)
- Vehicle age (> 10 years = higher risk)
```

### 📸 Photo diagnosis

Upload a photo of your vehicle and the model reports one or more of:

- **Flat tire**
- **Smoke or leak**
- **Visible damage**
- **Normal** (nothing found)

Each result carries a confidence score and one sentence naming what in the image led to it. Accuracy has not been measured against a labelled test set, so treat the output as a prompt to look closer, not a diagnosis.

### 🎤 Engine-sound diagnosis

Record the engine and the model reports one of:

- **Normal**
- **Misfire**
- **Battery issue**
- **Unknown** (recording too short, too noisy, or not an engine)

Same caveat as above: it is unmeasured, and it reports "unknown" rather than guessing.

### 🗺️ Real-Time Tracking

- **Provider location sharing**
- **Live ETA calculations**
- **Route optimization**
- **Geofencing for service areas**

---

## 👥 User Roles

### 🚗 User (Customer)
- Submit assistance requests
- Track provider location
- View service history
- Rate and review providers

### 🔧 Service Provider
- View nearby requests
- Accept/reject jobs
- Update service status
- Manage availability
- Track earnings and ratings

### 👑 Administrator
- Manage users and providers
- View platform analytics
- Handle disputes
- System configuration

---

## 📊 API Documentation

### Authentication Endpoints

```http
POST /api/auth/signup
POST /api/auth/login
GET  /api/auth/me
PUT  /api/auth/profile
```

### User Endpoints

```http
POST /api/user/request-help
GET  /api/user/requests
GET  /api/user/requests/:id
PUT  /api/user/requests/:id/cancel
```

### Provider Endpoints

```http
GET  /api/provider/nearby-requests
PUT  /api/provider/requests/:id/accept
GET  /api/provider/requests
PUT  /api/provider/requests/:id/status
```

### Creating an admin

Nobody can sign up as an admin. From `backend/`, set `ADMIN_EMAIL`, `ADMIN_PHONE` and `ADMIN_PASSWORD` (12 characters or more), then run `npm run create-admin`.

### Admin Endpoints

```http
GET  /api/admin/dashboard
GET  /api/admin/users
GET  /api/admin/requests
GET  /api/admin/analytics
```

### AI Endpoints

```http
GET  /api/ai/status          # whether diagnosis is configured on this server
POST /api/ai/analyze         # photo and/or engine recording together
POST /api/ai/analyze-image
POST /api/ai/analyze-audio
POST /api/ai/predict-risk    # rule-based risk score
```

When diagnosis is not configured, the analyze endpoints return HTTP 503 with a reason. They never return a fabricated result.

---

## 🚀 Deployment

### Frontend Deployment (Vercel)

1. **Install Vercel CLI**
   ```bash
   npm i -g vercel
   ```

2. **Deploy frontend**
   ```bash
   cd frontend
   vercel --prod
   ```

3. **Configure environment variables** in Vercel dashboard

### Backend Deployment (Render)

1. **Create Render account**
2. **Connect GitHub repository**
3. **Configure Web Service**
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Environment variables from `.env`

### Database Setup

**MongoDB Atlas (Recommended)**
1. Create free cluster
2. Configure network access
3. Update `MONGODB_URI` in environment

**Local MongoDB**
```bash
# Install MongoDB
brew install mongodb-community

# Start service
brew services start mongodb-community
```

---

## 🧪 Testing

### Running Tests

```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test
```

### Test Coverage

- Unit tests for API endpoints
- Integration tests for user flows
- Component testing for React components
- Socket.io connection testing

---

## 🔧 Development

### Project Structure

```
driveguardian/
├── backend/                 # Node.js API server
│   ├── models/              # MongoDB models
│   ├── routes/              # API routes
│   ├── middleware/          # Express middleware
│   ├── utils/               # Utility functions
│   └── uploads/             # File upload directory
├── frontend/                # React application
│   ├── src/
│   │   ├── components/      # Reusable components
│   │   ├── contexts/        # React contexts
│   │   ├── pages/           # Page components
│   │   └── hooks/           # Custom hooks
│   └── public/              # Static assets
└── docs/                    # Documentation
```

### Code Style

- **ESLint** for code linting
- **Prettier** for code formatting
- **Conventional Commits** for commit messages
- **TypeScript** ready (can be upgraded)

### Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

---

## 📈 Performance

### Optimization Techniques

- **Lazy loading** for React components
- **Image optimization** with WebP support
- **API response caching**
- **Database indexing** for queries
- **Socket.io room management**
- **File compression** for uploads

### Monitoring

- **Response time tracking**
- **Error logging**
- **User analytics**
- **System health checks**

---

## 🔒 Security

### Security Measures

- **JWT authentication** with refresh tokens
- **Password hashing** with bcrypt
- **Rate limiting** for API endpoints
- **CORS configuration**
- **Input validation** and sanitization
- **File upload restrictions**
- **SQL injection prevention**

### Best Practices

- Environment variable protection
- Regular security audits
- Dependency vulnerability scanning
- Secure file storage
- API access logging

---

## 🤝 Support

### Getting Help

- 📖 [Documentation](#documentation)
- 🐛 [Report issues](https://github.com/saipraveen-k/SafeRide-AI/issues)

### FAQ

**Q: How do I get a Google Maps API key?**
A: Visit [Google Cloud Console](https://console.cloud.google.com/) and enable the Maps JavaScript API.

**Q: Can I use my own models?**
A: Yes. `/backend/services/vehicleDiagnosis.js` is the only place that calls a model. Swap the `callModel` function for your own and keep the same return shape, including `available: false` on failure so the app keeps reporting honestly.

**Q: How do I add new issue types?**
A: Update the issue types array in frontend components and backend validation.

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- **React Team** for the amazing framework
- **MongoDB** for the flexible database
- **Socket.io** for real-time communication
- **Tailwind CSS** for the utility-first CSS framework
- **Lucide** for the beautiful icon set

---

<div align="center">

**Built by [Sai Praveen](https://github.com/saipraveen-k)**

</div>
