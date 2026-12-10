frontend/
├── public/
├── src/
│ ├── main.tsx
│ ├── App.tsx
│ │
│ ├── modules/ ← Mirror backend modules
│ │ ├── canvas/
│ │ │ ├── components/ ← CanvasStage, ShapeRenderer, StickyNote
│ │ │ ├── hooks/ ← useCanvas, useViewportCulling
│ │ │ ├── stores/ ← Zustand/Redux for canvas state
│ │ │ └── types/ ← Element, AppState interfaces
│ │ │
│ │ ├── collaboration/
│ │ │ ├── components/ ← CommentThread, PresenceAvatars, CursorLayer
│ │ │ ├── hooks/ ← useWebSocket, useRoomSync
│ │ │ └── services/ ← STOMP client wrapper
│ │ │
│ │ ├── auth/
│ │ │ ├── components/ ← LoginForm, RegisterForm
│ │ │ ├── hooks/ ← useAuth
│ │ │ └── services/ ← auth API calls
│ │ │
│ │ └── admin/
│ │ ├── components/ ← StatsChart, TrafficGraph
│ │ └── pages/ ← AdminDashboard
│ │
│ ├── shared/
│ │ ├── api/ ← axios instance, REST client
│ │ ├── ws/ ← STOMP/SockJS config
│ │ ├── ui/ ← buttons, modals, toolbars
│ │ └── utils/ ← debounce, geometry helpers
│ │
│ ├── pages/ ← Route-level pages
│ │ ├── CanvasPage.tsx
│ │ ├── DashboardPage.tsx
│ │ └── AdminPage.tsx
│ │
│ └── styles/
│
├── package.json
├── vite.config.ts (or next.config.js)
└── tsconfig.json

backend/
├── src/main/java/com/yourwhiteboard/
│ │
│ ├── WhiteboardApplication.java
│ │
│ ├── collaboration/ ← Module 1
│ │ ├── CollaborationService.java (public API)
│ │ ├── WebSocketConfig.java
│ │ ├── StompController.java
│ │ └── internal/
│ │ ├── LwwMergeService.java
│ │ ├── RoomRegistry.java
│ │ └── PresenceTracker.java
│ │
│ ├── canvas/ ← Module 2
│ │ ├── CanvasService.java (public API)
│ │ ├── CanvasController.java
│ │ └── internal/
│ │ ├── DrawingRepository.java
│ │ ├── DrawingEntity.java
│ │ └── ElementDto.java
│ │
│ ├── user/ ← Module 3
│ │ ├── UserService.java (public API)
│ │ ├── AuthController.java
│ │ └── internal/
│ │ ├── UserRepository.java
│ │ ├── UserEntity.java
│ │ ├── JwtService.java
│ │ └── SecurityConfig.java
│ │
│ ├── comments/ ← Module 4
│ │ ├── CommentService.java
│ │ ├── CommentController.java
│ │ └── internal/
│ │ ├── CommentRepository.java
│ │ └── CommentEntity.java
│ │
│ ├── admin/ ← Module 5
│ │ ├── AdminController.java
│ │ └── internal/
│ │ └── UsageMetrics.java
│ │
│ └── shared/ ← Cross-cutting only
│ ├── config/ ← CORS, Jackson, Hikari
│ ├── exception/ ← GlobalExceptionHandler
│ └── dto/ ← Shared DTOs
│
├── src/main/resources/
│ ├── application.yml
│ ├── application-dev.yml
│ └── db/migration/ ← Flyway SQL scripts
│ ├── V1**init_users.sql
│ ├── V2**init_drawings.sql
│ └── V3\_\_init_comments.sql
│
├── src/test/java/
│ └── ModularityTests.java ← Spring Modulith boundary check
│
└── pom.xml
