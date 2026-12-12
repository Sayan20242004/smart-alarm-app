## Project Structure


SmartAlarm/
│
├── android/
│   └── app/
│       ├── build.gradle
│       └── src/
│           └── main/
│               ├── AndroidManifest.xml
│               ├── assets/
│               │
│               └── java/
│                   └── com/
│                       └── smartalarm/
│                           ├── alarms/
│                           │   └── # Native alarm implementation
│                           │
│                           ├── objectdetection/
│                           │   └── # Object detection logic
│                           │
│                           ├── objectembedding/
│                           │   └── # Object embedding generation
│                           │
│                           └── objectrecognition/
│                               └── # Object recognition logic
│
├── ios/
│   └── # iOS native project files
│
├── src/
│   └── # Application source code and components
│
├── __tests__/
│   └── # Application tests
│
├── App.tsx                 # Main application entry point
├── index.js                # React Native entry point
├── app.json                # Application configuration
├── package.json            # Dependencies and scripts
├── package-lock.json       # Dependency lock file
├── babel.config.js         # Babel configuration
├── metro.config.js         # Metro bundler configuration
├── tsconfig.json           # TypeScript configuration
├── jest.config.js          # Jest configuration
├── .eslintrc               # ESLint configuration
├── .gitignore              # Git ignored files
└── README.md               # Project documentation


### Android Native Components

| Directory | Responsibility |
|---|---|
| `alarms/` | Native alarm functionality |
| `objectdetection/` | Detecting objects |
| `objectembedding/` | Generating object embeddings |
| `objectrecognition/` | Recognizing objects |
| `assets/` | Native model and supporting assets |

