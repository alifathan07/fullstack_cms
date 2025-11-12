import express from "express";
import cors from "cors";
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { dashboardRouter } from "./routes/dashboard.js";
import { authRoute } from "./routes/auth.js";
import 'colors'; // Correct import
import session from "express-session";
import { apiRoute } from "./routes/api.js";

const app = express();
app.use(cors());
// security headers
app.use(helmet());
// basic request logging
app.use(morgan('tiny'));
// basic rate limiting for public APIs
app.use('/api/', rateLimit({ windowMs: 60 * 1000, max: 60 }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// Serve static files from the public directory
app.use(express.static('public', {
    setHeaders: (res, path) => {
        if (path.endsWith('.jpg') || path.endsWith('.png') || 
            path.endsWith('.gif') || path.endsWith('.webp')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000'); // 1 year
        }
    }
}));
app.set('view engine', 'ejs');
import expressSession from "express-session";
import connectPgSimple from "connect-pg-simple";

const PgSession = connectPgSimple(expressSession);
const PORT = process.env.PORT || 3000;





app.use(session({
    store: new PgSession({
        conString: process.env.DATABASE_URL, // Neon DB URL (same as Prisma)
        tableName: 'Session',                 // Table for sessions
    }),
    secret: process.env.SESSION_SECRET || 'voidx',
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 1000 * 60 * 60, // 1 hour
        secure: false            // true if using HTTPS
    }
}));

app.use('/dashboard', dashboardRouter);
app.use('/', authRoute);
app.use('/api', apiRoute);

// healthcheck
app.get('/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

app.listen(PORT, () => console.log(`Server running on port ${PORT}`.blue));

export default app;

