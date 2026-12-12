# MOMEN TAREK — PREMIUM DEVELOPER PORTFOLIO
## Master Implementation Specification for Claude Code — V2

**Project:** Momen Tarek — Software Engineer & Full Stack Developer  
**Implementation:** From scratch — no existing codebase  
**Primary goal:** Build a premium, highly interactive personal developer platform that feels custom-designed and product-grade, not like an AI-generated portfolio template.

---

# 0. NON-NEGOTIABLE EXECUTION RULES

Claude Code must follow these rules throughout the implementation:

1. Build from scratch. There is no existing codebase to preserve.
2. Do not use a generic portfolio template, portfolio starter, copied Dribbble design, or boilerplate visual system.
3. Do not invent professional experience, projects, achievements, metrics, clients, employers, technologies, or claims.
4. Use the supplied CV and approved project content as the source of truth for factual profile information.
5. The site must be useful with animations disabled. Animation must enhance the interface, never compensate for weak layout/design.
6. The public website must be dynamic and database-driven.
7. The admin dashboard must allow Momen to control all meaningful content without editing source code.
8. The public site must never expose admin functionality.
9. Admin authentication must use secure password hashing and httpOnly cookies. Never store plaintext passwords.
10. Never put secrets in source control.
11. Build in phases. Each phase must leave the application in a runnable state.
12. Before beginning a later phase, verify that the previous phase builds, runs, and has no known critical errors.
13. Prefer maintainable architecture over clever abstractions.
14. Use TypeScript strictly. Avoid `any` unless there is a documented technical reason.
15. Use accessible semantic HTML and keyboard-accessible interactions.
16. Respect `prefers-reduced-motion`.
17. Mobile is a first-class experience, not a reduced desktop layout.
18. Use loading, empty, error, success, hover, focus, active, and disabled states intentionally.
19. No lorem ipsum. Seed the database with real approved content.
20. Do not add a blog in v1.

---

# 1. PRODUCT VISION

This is not simply a portfolio.

It is a personal developer platform with three layers:

### Layer A — Public Experience
A premium interactive website that communicates:

- who Momen is
- what he builds
- his engineering capabilities
- his professional experience
- selected projects
- technical depth
- education and certifications
- contact information
- current availability
- downloadable/viewable CV

### Layer B — Content Management System
A private admin application where Momen can manage the complete website without changing code.

### Layer C — Intelligence / Analytics
A private analytics system that measures:

- visits
- unique visitors
- sessions
- time on page
- time on site
- bounce rate
- top pages
- top projects
- traffic sources
- device types
- CV views/downloads
- GitHub clicks
- LinkedIn clicks
- contact submissions
- project demo clicks
- subscriber growth
- live/active visitors where technically practical

---

# 2. BRANDING

## Primary title

**Software Engineer & Full Stack Developer**

This exact positioning should be used as the main professional identity.

Secondary wording can communicate that Momen builds full-stack applications across:

- .NET / ASP.NET Core
- Spring Boot
- Node.js
- React
- Angular
- Next.js
- databases
- AI-powered applications

Do not claim a specific number of years of experience unless that number is explicitly approved later.

---

# 3. SOURCE-OF-TRUTH PROFILE

Use the uploaded CV as the initial factual source.

Known profile information includes:

- Name: Momen Tarek Nagaty
- Role: Full Stack Developer / Software Engineer
- Location: Cairo, Egypt
- Email: momen.tarek.ngaty@gmail.com
- LinkedIn: linkedin.com/in/momen-tarek
- GitHub: github.com/momen-tarek111
- Education: Bachelor of Computer and Information Science, Ain Shams University, 2022–2026
- CGPA: 3.5 (B+)

Experience:

- Full Stack Developer — Quantum Skillup
  - Jan 2026 – Aug 2026
- Full Stack Developer — UE Technology
  - Nov 2025 – Jan 2026

Projects currently documented in the CV:

1. Quick Show — Full-Stack Movie Ticket Booking Platform
2. Crane Lift Planning Management System
3. AI-Powered Oral Cancer Detection & Segmentation Platform
4. Musify — Full-Stack Music Streaming Platform
5. Billing Management System
6. YOOM — Video Conferencing Platform

Certificates:

- Data Analysis Crash Course — Orange Digital Center & Instant
- Web Development using Angular — ITI
- Front-end Web Development Diploma — SEF Academy

Extracurricular:

- Vice Head and Instructor at Support ASU Web Committee
- Member of Support ASU Web Committee

Skills documented in the CV include:

Languages:
C, C++, C#, Java, JavaScript, TypeScript, Python, Scala, HTML, CSS

Databases:
MongoDB, SQL Server, MySQL, PostgreSQL, SQLite

Frameworks:
ASP.NET, Spring Boot, Node.js, React, Angular, Next.js, Flask, NestJS

Other:
Git, GitHub, Docker, Data Structures, Algorithms, OOP, APIs, Linux, Figma, Bootstrap, Tailwind CSS, Automation, Zoho Development, Entity Framework, Prisma ORM

Soft skills:
Leadership, Teamwork, Communication, Problem Solving, Time Management

Languages:
Arabic — Native
English — Fluent in technical/professional communication

---

# 4. CORE UX PRINCIPLE

A recruiter should be able to open `/` and understand the complete professional profile without needing to visit another page.

The Home page must therefore include:

1. Hero
2. Availability status
3. About snapshot
4. Selected projects
5. Skills
6. Experience snapshot
7. Education
8. Certificates
9. CV CTA
10. Contact CTA
11. Social links
12. Subscriber option
13. Footer

Subpages provide depth, not missing essential information.

---

# 5. INFORMATION ARCHITECTURE

## Public routes

```text
/
 /projects
 /projects/[slug]
 /experience
 /about
 /contact
 /resume
```

## Admin routes

```text
/admin/login
/admin

/admin/content
/admin/content/home
/admin/content/about
/admin/content/projects
/admin/content/experience
/admin/content/skills
/admin/content/education
/admin/content/certificates

/admin/media
/admin/resume
/admin/messages
/admin/subscribers
/admin/analytics
/admin/settings
/admin/profile
```

No blog route in v1.

---

# 6. PUBLIC WEBSITE — DESIGN DIRECTION

## Design objective

The site must feel like:

- a premium developer product
- technically sophisticated
- cinematic
- intentional
- modern
- minimal but visually rich
- highly interactive
- credible to recruiters
- impressive to developers

Avoid:

- generic glassmorphism everywhere
- random gradients
- excessive neon
- giant meaningless 3D objects
- excessive card grids
- stock illustrations
- overused purple AI gradients
- random floating icons
- unnecessary scrolling animations
- template-like hero sections
- huge text with no information density

---

# 7. VISUAL LANGUAGE

## Typography

Primary body:
**Inter** or equivalent premium sans-serif.

Technical labels:
**JetBrains Mono**.

Use monospace selectively for:

```text
// ABOUT
01
SYSTEM.STATUS
<Software Engineer />
```

Never use monospace for long paragraphs.

## Spacing

Use an 8px spacing system with 4px micro adjustments.

## Layout

Use:

- asymmetric compositions where appropriate
- generous negative space
- strong visual hierarchy
- controlled content width
- responsive grids
- depth layering

Do not make every section look like a centered card.

---

# 8. COLOR SYSTEM

Dark theme is default.

Dark:

```text
Background Primary: #0a0e14
Background Secondary: #111722
Primary Text: #e6e6e6
Muted Text: #8b95a7
Accent: #00e5a0
Secondary Accent: #7dd3fc
Code Background: #161b22
Border: #22283a
```

Light:

```text
Background Primary: #f7f8fa
Background Secondary: #ffffff
Primary Text: #111722
Muted Text: #5f6878
Accent: #0ea472
Secondary Accent: #0284c7
Code Background: #f0f2f5
Border: #e2e4ea
```

Accent colors must be used as accents, not as giant backgrounds.

---

# 9. THE HERO — SIGNATURE EXPERIENCE

The hero must be the strongest visual area.

## Hero structure

Left:

```text
Small technical eyebrow
Software Engineer & Full Stack Developer
Momen Tarek
Short professional statement
CTA group
Availability status
```

Right:

A sophisticated 3D "Developer Universe".

---

# 10. ADVANCED 3D CONCEPT

Do not implement a simple rotating sphere.

Build a custom interactive 3D environment using:

- React Three Fiber
- drei
- Three.js
- custom shaders only where useful
- particles
- procedural geometry
- post-processing only if performance allows

## Developer Universe concept

Central object:

A dynamic abstract computational core.

Around it:

- orbiting nodes
- technology labels
- small geometric objects
- connection lines
- particle fields
- energy trails
- subtle depth layers

Technologies can include approved stack items such as:

```text
React
Angular
Next.js
ASP.NET
Spring Boot
Node.js
MongoDB
SQL Server
PostgreSQL
TypeScript
Python
```

Do not make every technology a floating logo. The visual language should be abstract and premium.

## Interaction

Mouse movement:

- subtle camera parallax
- orbit distortion
- magnetic spatial response

Hover:

- selected nodes react
- nearby elements respond
- labels become clearer

Scroll:

- hero scene gradually transforms
- camera changes position
- scene deconstructs/reconfigures as the next section arrives

The effect must be subtle enough to remain professional.

## Mobile

Do not force full 3D on low-power mobile devices.

Use a simplified scene or high-quality static/animated fallback.

## Reduced motion

If:

```text
prefers-reduced-motion: reduce
```

disable:

- camera movement
- particle motion
- aggressive transitions
- scroll-driven 3D deformation

Keep a beautiful static composition.

---

# 11. INTRO / BOOT SEQUENCE

First visit only.

Duration target:
1–2 seconds.

Example:

```text
> initializing portfolio...
> loading identity...
> loading systems...
> whoami
> momen-tarek
> role
> Software Engineer & Full Stack Developer
> status
> [live admin-controlled status]
```

Then transition into the site.

Rules:

- skippable
- never blocks navigation unnecessarily
- session/local-storage controlled
- disabled for reduced motion
- must not appear on every page load

---

# 12. NAVIGATION

Desktop navigation:

- logo/name
- Home
- Projects
- Experience
- About
- Contact
- CV
- theme toggle

Admin-controlled optional items should be possible later.

Header behavior:

- transparent/overlay initially
- transforms into a refined floating navigation on scroll
- subtle backdrop
- no oversized navbar

Mobile:

- compact navigation
- accessible menu
- smooth but restrained transition

---

# 13. THEME TOGGLE

Dark is default.

Light/dark switch must have:

- sun/moon morph
- animated transition
- persisted preference
- system preference fallback for first visit

Avoid flash of wrong theme during hydration.

---

# 14. CUSTOM CURSOR

Do NOT build a full replacement cursor everywhere.

Instead implement a **progressive enhancement cursor**:

Desktop only:

- subtle small dot
- optional trailing effect
- magnetic behavior only on selected interactive targets

Hover states:

```text
Button → slight attraction
Project → cursor expands subtly
External link → directional indicator
```

Never interfere with:

- text selection
- inputs
- accessibility
- browser-native behavior

Mobile:
disabled.

---

# 15. HOME PAGE SECTIONS

## 15.1 Hero

Content:
- name
- title
- short positioning statement
- status
- CTA
- 3D scene

CTAs:

```text
Explore My Work
View Resume
Let's Talk
```

---

## 15.2 About Snapshot

Use a concise admin-controlled summary.

Include:

- short biography
- location
- education
- current status
- technology focus

Add a "Read full profile" CTA.

---

## 15.3 Selected Projects

Default seed projects can include:

- Quick Show
- Crane Lift Planning Management System
- OralCancerAI

But this must be controlled by admin.

Project card behavior:

- terminal-inspired chrome
- image
- category
- technology badges
- short summary
- subtle 3D tilt
- hover depth
- CTA

No excessive tilt.

---

## 15.4 Skills

Do not create a boring wall of badges.

Use an interactive technology map / constellation.

Possible structure:

```text
Languages
Frameworks
Databases
Tools
Other
```

Hovering a skill can highlight related technologies.

All data comes from admin.

---

## 15.5 Experience

Use a premium timeline.

Each entry:

```text
Company
Role
Date
Short summary
3–5 bullets
Technology tags
```

Expandable details.

---

## 15.6 Education

Display:

Bachelor of Computer and Information Science
Ain Shams University
2022–2026
CGPA 3.5 (B+)

Allow admin editing.

---

## 15.7 Certificates

Horizontal/stacked premium presentation.

Certificate:
- title
- issuer
- date
- optional verification URL
- optional image/PDF

---

## 15.8 Resume CTA

Strong section:

```text
Want the complete technical profile?

View Resume
Download CV
```

---

## 15.9 Contact

Premium contact section.

Fields:

```text
Name
Email
Subject
Message
```

Submit to backend.

Store submissions in DB.

Send notification email to Momen.

Admin can:

- view
- mark read
- archive
- delete

---

## 15.10 Subscriber

Small footer-area module:

```text
Want to know when I ship something new?
[ email ] [ Notify me ]
```

No popup.

Double opt-in.

Unsubscribe link.

---

# 16. PROJECT CASE STUDY SYSTEM

Every project must support a deep-dive page.

## Project structure

```text
Project Hero
Overview
Problem
Solution
My Role
Architecture
Key Features
Technology Stack
Technical Challenges
Technical Decisions
Screenshots
Optional Demo Video
Results / Outcome
Links
Related Projects
```

Not every field has to be populated.

Empty fields should not render.

---

# 17. PROJECT MEDIA

Project media must support:

- multiple images
- thumbnails
- hero image
- optional video
- optional architecture diagram
- optional GIF
- optional external demo

Use Cloudinary.

Images must support:

- responsive transformation
- lazy loading
- optimized formats
- alt text
- captions

---

# 18. PROJECT ADMIN BUILDER

Admin project editor should support:

```text
Title
Slug
Short Description
Full Description
Category
Role
Start Date
End Date
Tech Stack
Problem
Solution
Architecture
Features
Challenges
Technical Decisions
Outcome
GitHub URL
Live URL
Demo Video URL
Featured
Published
Order
Hero Media
Gallery
```

Allow drag-and-drop ordering.

Allow section visibility.

Allow draft/published state.

---

# 19. ADMIN DASHBOARD

The dashboard should feel like a real SaaS admin product.

## Dashboard home

Show:

```text
Total Projects
Published Projects
Unread Messages
CV Downloads
Total Visitors
Unique Visitors
Average Time on Site
Subscribers
```

Recent activity:

```text
New message
Project updated
New subscriber
CV download
```

Quick actions:

```text
Add Project
Edit Home
Upload CV
View Messages
Open Analytics
```

---

# 20. ADMIN CONTENT MANAGEMENT

Everything meaningful must be editable.

## Home

Admin can control:

- hero title
- subtitle
- description
- CTA labels
- CTA visibility
- hero visual settings
- selected projects
- section visibility
- section order
- section headings
- section descriptions
- status

## About

- short bio
- long bio
- objective
- facts
- education

## Skills

- categories
- skills
- icons
- order
- visibility

## Experience

- company
- role
- dates
- bullets
- technologies
- visibility
- order

## Certificates

- title
- issuer
- date
- URL
- image
- order
- visibility

---

# 21. PAGE BUILDER

Create a controlled page/section configuration system.

Do NOT build a fully arbitrary Webflow clone.

Instead support known section types:

```text
hero
about
projects
skills
experience
education
certificates
resume
contact
subscriber
customText
```

Admin can:

- reorder sections
- enable/disable sections
- edit supported section content

This gives full control without creating an unnecessarily complex CMS.

---

# 22. RESUME SYSTEM

Admin:

```text
Upload Resume PDF
Replace Resume
Set current resume
View
Delete old resume
```

Public:

```text
/resume
```

Must provide:

- embedded PDF viewer where supported
- download button
- fallback download behavior

Track:

- resume views
- resume downloads

The public "View Resume" and "Download CV" actions must be distinguishable in analytics.

---

# 23. CONTACT MESSAGE SYSTEM

Database entity:

```text
ContactMessage {
  id
  name
  email
  subject
  message
  status
  createdAt
  readAt
}
```

Statuses:

```text
new
read
archived
```

Admin features:

- inbox
- search
- filters
- read/unread
- archive
- delete
- view message details

Never expose messages publicly.

---

# 24. ANALYTICS SYSTEM

Build first-party analytics.

## Track

### Visitor

- anonymous session ID
- first seen
- last seen
- returning/new

### Page view

- route
- referrer
- device
- timestamp
- time on page

### Events

Track meaningful interactions:

```text
cv_view
cv_download
github_click
linkedin_click
email_click
whatsapp_click
project_view
project_live_click
project_github_click
contact_submit
subscriber_signup
```

## Dashboard metrics

```text
Total Visits
Unique Visitors
Returning Visitors
Average Session Duration
Average Page Duration
Bounce Rate
Pages per Session
CV Views
CV Downloads
Contact Submissions
Subscribers
```

---

# 25. ANALYTICS DASHBOARD

Include:

### Overview cards

- Today
- 7 days
- 30 days
- All time

### Charts

- visits over time
- unique visitors over time
- session duration
- page views

### Top pages

```text
Path
Views
Unique visitors
Avg duration
```

### Top projects

```text
Project
Views
GitHub clicks
Live clicks
```

### Traffic sources

Examples:

```text
LinkedIn
GitHub
Google
Direct
Other
```

### Devices

```text
Desktop
Mobile
Tablet
```

### Conversion-style events

```text
CV downloads
Contact submissions
Subscribers
GitHub clicks
LinkedIn clicks
```

---

# 26. ANALYTICS PRIVACY

Do not store unnecessary PII.

Do not store raw IP addresses.

Use anonymous identifiers.

Document what is collected.

Provide a short footer/privacy disclosure such as:

```text
This site uses anonymous usage analytics to improve the experience.
```

Analytics must never slow the page.

Use `sendBeacon` where appropriate.

---

# 27. LIVE VISITOR FEATURE

If technically feasible on the chosen hosting architecture:

Admin can see:

```text
Currently active visitors
Current page
Device
Last activity
```

Use lightweight heartbeat logic.

Do not create expensive persistent connections if they are not appropriate for the deployment environment.

If implementation becomes disproportionately expensive or unreliable on serverless infrastructure, implement a simpler "recent active sessions" view instead.

---

# 28. AVAILABILITY STATUS

Admin-controlled.

Supported states:

```text
employed_office
employed_remote
open_to_work
freelance_available
```

Admin can edit the label.

Examples:

```text
Currently working full-time
Working remotely
Open to new opportunities
Available for freelance / contract work
```

Display in:

- Hero
- Header
- Contact
- Boot sequence

Do not hardcode the current status.

---

# 29. SUBSCRIBER SYSTEM

Build from scratch.

## Visitor

Email input.

Flow:

```text
Submit email
↓
Validate
↓
Create unconfirmed subscriber
↓
Send confirmation email
↓
Confirm
↓
confirmed = true
```

## Subscriber entity

```text
Subscriber {
  id
  email
  confirmed
  confirmationTokenHash
  unsubscribeTokenHash
  subscribedAt
  confirmedAt
}
```

Do not store plaintext confirmation tokens if avoidable.

## Admin

Show:

- total subscribers
- confirmed
- unconfirmed
- search
- remove
- export if later approved

---

# 30. UPDATE NOTIFICATIONS

When publishing a genuinely new project or experience entry:

Admin sees:

```text
Notify subscribers about this publication
[checkbox]
```

Default:
OFF.

If enabled:

- send professional email
- only confirmed subscribers
- include unsubscribe
- log notification attempt/result
- avoid duplicate notification for the same publication

---

# 31. EMAIL SYSTEM

Use a transactional email provider such as Resend.

Templates:

1. Contact notification
2. Subscriber confirmation
3. New project notification
4. New experience notification
5. Unsubscribe confirmation if useful

Keep emails simple and professional.

---

# 32. DATABASE DESIGN

Recommended:
MongoDB Atlas + Mongoose.

Collections:

```text
users
siteSettings
homeSections
projects
experience
skills
education
certificates
contactMessages
subscribers
pageViews
visitorSessions
analyticsEvents
media
resumeVersions
notificationLogs
```

---

# 33. IMPORTANT DATA MODEL DETAILS

## Project

```text
{
  id,
  slug,
  title,
  shortDescription,
  overview,
  problem,
  solution,
  role,
  architecture,
  features[],
  challenges[],
  technicalDecisions[],
  outcome,
  techStack[],
  category,
  startDate,
  endDate,
  heroMedia,
  gallery[],
  demoVideoUrl,
  liveUrl,
  githubUrl,
  featured,
  published,
  order,
  createdAt,
  updatedAt
}
```

## Experience

```text
{
  company,
  role,
  startDate,
  endDate,
  current,
  summary,
  bullets[],
  technologies[],
  visible,
  order
}
```

## Skill

```text
{
  category,
  name,
  icon,
  levelLabel,
  visible,
  order
}
```

Do not show arbitrary percentage skill bars unless Momen explicitly supplies those percentages.

---

# 34. SITE SETTINGS

```text
SiteSettings {
  name
  primaryTitle
  secondaryTitle
  email
  phone
  location
  githubUrl
  linkedinUrl
  whatsappUrl
  shortBio
  longBio
  objective
  seoTitle
  seoDescription
  ogImage
  favicon
  currentStatus
  currentStatusLabel
  currentStatusUpdatedAt
  resumeUrl
}
```

---

# 35. MEDIA LIBRARY

Admin should have a basic media library.

Features:

- upload
- preview
- search
- copy/use asset
- delete unused asset
- metadata
- Cloudinary URL
- alt text

Do not allow deleting an asset that is still referenced without warning.

---

# 36. AUTHENTICATION & SECURITY

Single admin account.

Use secure authentication.

Requirements:

- bcrypt or Argon2 password hashing
- httpOnly secure cookie
- CSRF-aware mutations
- server-side authorization
- protected API routes
- rate limit login
- validation on every write
- sanitize rich text/markdown
- secure headers
- no secrets in client bundle
- no admin credentials in repository
- no password in documentation

Environment variables:

```text
MONGODB_URI
AUTH_SECRET
ADMIN_EMAIL
ADMIN_PASSWORD_HASH
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
RESEND_API_KEY
```

Add any required additional variables only when necessary.

---

# 37. API DESIGN

Use typed server-side service functions and route handlers where appropriate.

Examples:

```text
GET    /api/projects
POST   /api/projects
GET    /api/projects/:id
PATCH  /api/projects/:id
DELETE /api/projects/:id

GET    /api/experience
POST   /api/experience
PATCH  /api/experience/:id
DELETE /api/experience/:id

GET    /api/skills
POST   /api/skills
PATCH  /api/skills/:id
DELETE /api/skills/:id

GET    /api/messages
PATCH  /api/messages/:id
DELETE /api/messages/:id

POST   /api/contact

POST   /api/analytics/pageview
POST   /api/analytics/event

POST   /api/subscribers
GET    /api/subscribers/confirm
GET    /api/subscribers/unsubscribe

GET    /api/settings
PATCH  /api/settings

POST   /api/media/upload
```

Admin mutations must be authorized server-side.

---

# 38. TECH STACK

Recommended stack:

```text
Next.js
TypeScript
React
Tailwind CSS
Framer Motion
React Three Fiber
drei
Three.js
MongoDB Atlas
Mongoose
Cloudinary
Resend
Recharts
Zod
```

Use current stable package versions compatible with the project at implementation time.

Do not blindly copy dependency versions from this document.

---

# 39. ARCHITECTURE

Suggested structure:

```text
src/
  app/
    (site)/
    admin/
    api/

  components/
    ui/
    layout/
    navigation/
    sections/
    projects/
    experience/
    analytics/
    admin/
    three/

  lib/
    db/
    auth/
    cloudinary/
    email/
    analytics/
    validation/
    utils/

  models/
  services/
  hooks/
  types/
  config/

  styles/
```

Keep database access out of visual components.

Keep business logic in services.

Keep validation schemas centralized.

---

# 40. COMPONENT SYSTEM

Build reusable primitives first.

Examples:

```text
Button
IconButton
Badge
StatusBadge
Card
TerminalCard
ProjectCard
SectionHeader
Container
Input
Textarea
Select
Modal
Drawer
Toast
Tabs
Tooltip
DataTable
EmptyState
Skeleton
ConfirmDialog
FileUploader
MediaPicker
ThemeToggle
```

Each must support:

- hover
- focus
- active
- disabled
- loading where relevant

---

# 41. ANIMATION SYSTEM

Use Framer Motion.

Create reusable motion primitives:

```text
FadeIn
Reveal
SlideIn
StaggerContainer
TextReveal
PageTransition
ScaleIn
```

Avoid one-off animation code everywhere.

Animation timing must be consistent.

Use:

- opacity
- transform
- clip-path
- layout transitions

Avoid excessive blur animations.

---

# 42. SPECIAL EFFECTS

Use sparingly:

### Glitch text
For major headings only.

### Scanlines
Dark mode, extremely subtle.

### Grid
Subtle background layer.

### Terminal chrome
Project cards and selected technical panels.

### Magnetic interaction
Selected CTAs.

### 3D tilt
Selected project cards.

### Cursor trail
Very subtle desktop enhancement.

Every effect must have a reason.

---

# 43. PERFORMANCE

Target:

- fast initial render
- high Lighthouse performance
- low JavaScript on non-interactive pages
- optimized images
- lazy-loaded 3D
- lazy-loaded heavy client components
- dynamic imports for Three.js scene
- no unnecessary client components

3D must not block the main page.

Use static fallback while the 3D scene loads.

---

# 44. ACCESSIBILITY

Minimum:

- WCAG AA contrast
- keyboard navigation
- visible focus
- semantic headings
- accessible buttons
- labels for inputs
- alt text
- reduced motion
- screen-reader-friendly navigation
- no interaction dependent solely on hover

Custom cursor must never remove the native interaction model.

---

# 45. SEO

Implement:

- metadata per page
- canonical URLs
- Open Graph
- Twitter/X cards
- sitemap
- robots.txt
- structured data where appropriate
- project-specific metadata
- meaningful titles/descriptions

Potential Person structured data:

```text
name
jobTitle
url
sameAs
```

Only use verified links.

---

# 46. ERROR & LOADING UX

Public:

- skeletons
- graceful fallback
- 404 project page
- API failure handling

Admin:

- loading states
- mutation progress
- success toast
- validation errors
- server errors
- empty states
- confirmation dialogs for destructive actions

Never show raw stack traces to users.

---

# 47. MOBILE EXPERIENCE

Required breakpoints should be designed intentionally.

Mobile must have:

- simplified 3D
- no custom cursor
- touch-friendly controls
- readable typography
- no horizontal overflow
- optimized project galleries
- mobile admin usability

Test at:

```text
320px
375px
390px
430px
768px
1024px
1280px
1440px+
```

---

# 48. ADMIN UI VISUAL DIRECTION

The admin is not part of the public cinematic experience.

Admin should feel like:

- premium SaaS dashboard
- clean
- efficient
- data-oriented

Use:

- sidebar
- top bar
- cards
- tables
- drawers/modals
- forms
- charts

Public site can be expressive.
Admin should prioritize productivity.

---

# 49. ADMIN SIDEBAR

```text
Dashboard

CONTENT
  Home
  About
  Projects
  Experience
  Skills
  Education
  Certificates

MEDIA
  Media Library
  Resume

COMMUNICATION
  Messages
  Subscribers

INSIGHTS
  Analytics

SYSTEM
  Settings
  Profile
```

---

# 50. HOME PAGE BUILDER UI

Admin should show:

```text
HOME SECTIONS

☰ Hero
☰ About
☰ Selected Projects
☰ Skills
☰ Experience
☰ Education
☰ Certificates
☰ Resume CTA
☰ Contact
☰ Subscriber
```

Each:

```text
Visible [toggle]
Edit
Reorder
```

Do not make section editing arbitrary HTML.

---

# 51. PROJECT MANAGEMENT UX

Project table:

```text
Project
Status
Featured
Views
Updated
Actions
```

Actions:

```text
Edit
Preview
Duplicate
Publish/Unpublish
Delete
```

Editor:

Use tabs:

```text
Basic
Case Study
Technology
Media
Links
SEO
Publishing
```

This keeps large project forms manageable.

---

# 52. ANALYTICS EVENT ARCHITECTURE

Central event names:

```text
PAGE_VIEW
PROJECT_VIEW
PROJECT_LIVE_CLICK
PROJECT_GITHUB_CLICK
CV_VIEW
CV_DOWNLOAD
CONTACT_SUBMIT
EMAIL_CLICK
LINKEDIN_CLICK
GITHUB_CLICK
WHATSAPP_CLICK
SUBSCRIBER_SIGNUP
```

Store metadata only when useful.

Example:

```text
{
  event,
  sessionId,
  path,
  entityId,
  metadata,
  createdAt
}
```

---

# 53. NOTIFICATION LOGGING

When a subscriber notification is sent:

```text
NotificationLog {
  type
  entityId
  subscriberId
  status
  providerMessageId
  sentAt
  error
}
```

Avoid sending duplicates.

---

# 54. INITIAL SEED DATA

Seed only verified data.

Projects:

- Quick Show
- Crane Lift Planning Management System
- AI-Powered Oral Cancer Detection & Segmentation Platform
- Musify
- Billing Management System
- YOOM

Experience:

- Quantum Skillup
- UE Technology

Certificates:

- Orange Digital Center & Instant
- ITI
- SEF Academy

Education:

- Ain Shams University

Do not fabricate:

- client names
- revenue
- user counts
- performance percentages
- awards
- testimonials
- job responsibilities not supported by source material

---

# 55. CONTENT THAT MUST BE ADMIN-EDITABLE

Everything below must come from DB:

```text
Hero text
Hero CTA
Status
About
Skills
Experience
Education
Certificates
Projects
Project ordering
Featured projects
Contact information
Social links
Resume
SEO metadata
Home section visibility
Home section ordering
Subscriber settings
```

---

# 56. PHASED IMPLEMENTATION PLAN

This is the most important part for Claude Code.

Each phase is intentionally scoped so it can be executed separately.

---

## PHASE 0 — PROJECT CONTRACT & DESIGN TOKENS

### Goal

Establish the project architecture and visual language.

### Tasks

- initialize Next.js + TypeScript
- configure Tailwind
- configure fonts
- establish CSS variables
- dark/light theme
- base container
- spacing tokens
- typography scale
- shadow/elevation tokens
- breakpoints
- basic accessibility setup
- linting
- formatting
- strict TypeScript

### Deliverable

A clean running application with a design-system demo page.

### Do NOT

- build database
- build admin
- build 3D
- build analytics

---

# PHASE 1 — CORE UI SYSTEM

### Goal

Build reusable UI primitives.

### Build

- buttons
- inputs
- badges
- cards
- terminal card
- section headers
- modal
- toast
- skeleton
- empty state
- navigation
- theme toggle
- responsive container

### Deliverable

Component showcase route.

The design must already look premium without animations.

---

# PHASE 2 — PUBLIC STATIC EXPERIENCE

### Goal

Build the complete public site using seeded local data first.

### Build

- Home
- Projects
- Project detail
- Experience
- About
- Contact
- Resume

### Important

No database yet.

Use a typed local seed/content layer.

### Deliverable

A complete professional website with zero animation dependency.

---

# PHASE 3 — DATABASE & CONTENT MODEL

### Goal

Replace static content with MongoDB.

### Tasks

- MongoDB connection
- Mongoose models
- indexes
- seed script
- repository/service layer
- validation
- public data fetching

### Deliverable

Public website reads real content from DB.

---

# PHASE 4 — ADMIN AUTHENTICATION

### Goal

Secure private admin area.

### Tasks

- login
- password hashing
- secure session
- httpOnly cookie
- protected routes
- protected API
- logout
- login rate limiting
- admin middleware

### Deliverable

Secure `/admin`.

---

# PHASE 5 — ADMIN CMS CORE

### Goal

Momen can manage content.

### Build

- dashboard
- projects CRUD
- experience CRUD
- skills CRUD
- education CRUD
- certificates CRUD
- settings CRUD

### Deliverable

Changes made in admin appear publicly without redeployment.

---

# PHASE 6 — MEDIA & RESUME

### Goal

Professional content/media management.

### Build

- Cloudinary integration
- media library
- project image upload
- gallery
- resume upload
- resume viewer
- resume download

### Deliverable

Momen can replace media and CV without touching code.

---

# PHASE 7 — HOME PAGE BUILDER

### Goal

Full controlled section management.

### Build

- section visibility
- section ordering
- section-specific editing
- selected projects
- CTA controls

### Deliverable

Momen can reshape the Home page from admin without editing source code.

---

# PHASE 8 — CONTACT & MESSAGES

### Goal

Turn contact into a real communication system.

### Build

- contact API
- validation
- DB persistence
- email notification
- admin inbox
- read/archive/delete
- anti-spam/rate limiting

### Deliverable

Every contact submission is stored and manageable.

---

# PHASE 9 — ANALYTICS ENGINE

### Goal

First-party analytics.

### Build

- anonymous sessions
- page views
- event tracking
- time-on-page
- session duration
- referrer
- device
- aggregation
- retention strategy

### Deliverable

Raw analytics data is collected reliably.

---

# PHASE 10 — ANALYTICS DASHBOARD

### Goal

Professional analytics inside admin.

### Build

- KPI cards
- charts
- date filters
- top pages
- top projects
- traffic sources
- device breakdown
- CV metrics
- social clicks
- contact conversions
- subscriber metrics

### Deliverable

Complete private analytics dashboard.

---

# PHASE 11 — SUBSCRIBER SYSTEM

### Goal

Build update notification infrastructure.

### Build

- signup
- validation
- double opt-in
- confirmation
- unsubscribe
- subscriber management
- email templates
- notification logging

### Deliverable

Complete subscriber lifecycle.

---

# PHASE 12 — AVAILABILITY STATUS

### Goal

Make status dynamic.

### Build

- status editor
- custom label
- public badge
- header badge
- contact badge
- boot-sequence integration

---

# PHASE 13 — ADVANCED ANIMATION SYSTEM

### Goal

Layer motion on top of the already-professional site.

### Build

- scroll reveal
- stagger
- page transitions
- project hover
- 3D card tilt
- glitch heading
- magnetic CTA
- theme transition
- cursor enhancement

### Deliverable

Premium motion without visual clutter.

---

# PHASE 14 — ADVANCED 3D EXPERIENCE

### Goal

Build the signature Developer Universe.

### Build

- React Three Fiber
- custom scene
- central computational core
- orbiting nodes
- particles
- connections
- technology labels
- mouse interaction
- scroll interaction
- adaptive quality
- mobile fallback
- reduced motion fallback
- lazy loading

### Performance requirement

The 3D scene must never prevent the main content from rendering.

---

# PHASE 15 — BOOT SEQUENCE & CINEMATIC TRANSITIONS

### Goal

Create the final memorable identity.

### Build

- first-visit boot sequence
- skip
- session persistence
- live status injection
- transition to Home
- route transitions

---

# PHASE 16 — FINAL UX / ADMIN POLISH

### Public

Review:

- spacing
- typography
- responsiveness
- animations
- accessibility
- content density
- visual hierarchy

### Admin

Review:

- forms
- tables
- loading
- errors
- empty states
- confirmation flows
- keyboard usability

---

# PHASE 17 — SECURITY & HARDENING

Audit:

- authentication
- authorization
- API endpoints
- validation
- upload security
- file types
- rate limits
- headers
- cookies
- secrets
- environment variables
- injection risks
- XSS risks
- CSRF considerations

No critical security issue may remain before deployment.

---

# PHASE 18 — SEO / PERFORMANCE / ACCESSIBILITY

Run:

- Lighthouse
- mobile testing
- desktop testing
- accessibility checks
- metadata validation
- sitemap validation
- Open Graph validation
- image optimization
- bundle review

Verify reduced-motion behavior.

---

# PHASE 19 — DEPLOYMENT

Deploy to Vercel.

Configure:

```text
MongoDB
Cloudinary
Resend
Auth
Environment variables
```

Verify:

- production auth
- uploads
- emails
- analytics
- resume
- contact
- subscriber flow

---

# 57. CLAUDE CODE EXECUTION PROTOCOL

For every phase Claude Code must:

1. Read the entire specification relevant to the phase.
2. Inspect the current repository.
3. State a short implementation plan.
4. Implement the phase.
5. Run type checking.
6. Run linting.
7. Run tests where available.
8. Fix errors.
9. Verify the application starts.
10. Summarize files changed.
11. Summarize remaining work.
12. Stop at the phase boundary unless explicitly asked to continue.

Do not silently implement later phases.

---

# 58. DEFINITION OF DONE

A phase is not complete merely because files were created.

A phase is complete when:

- application runs
- TypeScript passes
- lint passes
- primary user flow works
- responsive behavior is acceptable
- no obvious console errors
- accessibility basics are satisfied
- loading/error states exist where needed
- implementation matches this specification

---

# 59. FINAL QUALITY BAR

The final website should feel like a custom-built product.

A recruiter should immediately understand:

```text
Who is Momen?
What does he build?
What technologies does he use?
What has he actually built?
Where has he worked?
How can I contact him?
How can I view his CV?
```

A developer should notice:

```text
Strong architecture
Technical depth
Real projects
Engineering thinking
Attention to UX
```

A visitor should remember:

```text
The experience was different.
The site felt intentional.
The projects were presented professionally.
```

---

# 60. THINGS CLAUDE CODE MUST NOT DO

Never:

- use lorem ipsum
- invent project metrics
- invent testimonials
- invent clients
- invent years of experience
- add fake awards
- use stock profile photos without approval
- copy a known portfolio template
- build every section as a card
- use excessive neon
- use random gradients
- overload the page with animations
- make the 3D scene more important than the content
- hide essential content behind animations
- store plaintext admin passwords
- expose admin APIs publicly
- hardcode content that is supposed to be admin-editable
- create a blog
- require redeployment for content changes

---

# 61. FINAL ACCEPTANCE CHECKLIST

## Public

- [ ] Home complete
- [ ] Projects complete
- [ ] Case studies complete
- [ ] Experience complete
- [ ] About complete
- [ ] Contact complete
- [ ] Resume viewer
- [ ] Resume download
- [ ] Dark/light theme
- [ ] Responsive
- [ ] Accessible
- [ ] SEO ready

## Admin

- [ ] Secure login
- [ ] Dashboard
- [ ] Home builder
- [ ] Projects CRUD
- [ ] Experience CRUD
- [ ] Skills CRUD
- [ ] Education CRUD
- [ ] Certificates CRUD
- [ ] Media library
- [ ] Resume management
- [ ] Messages
- [ ] Subscribers
- [ ] Analytics
- [ ] Settings

## Advanced

- [ ] 3D Developer Universe
- [ ] Reduced-motion fallback
- [ ] Mobile fallback
- [ ] Boot sequence
- [ ] Motion system
- [ ] Magnetic interactions
- [ ] Project depth effects
- [ ] Theme transition

## Analytics

- [ ] Visits
- [ ] Unique visitors
- [ ] Sessions
- [ ] Duration
- [ ] Bounce rate
- [ ] Top pages
- [ ] Top projects
- [ ] Referrers
- [ ] Devices
- [ ] CV views
- [ ] CV downloads
- [ ] GitHub clicks
- [ ] LinkedIn clicks
- [ ] Contact submissions
- [ ] Subscriber events

## Production

- [ ] Security audit
- [ ] Performance audit
- [ ] Accessibility audit
- [ ] SEO audit
- [ ] Vercel deployment
- [ ] Environment variables
- [ ] Production database
- [ ] Email provider
- [ ] Cloudinary
- [ ] Final responsive QA

---

# 62. MASTER IMPLEMENTATION ORDER

Claude Code should execute exactly in this conceptual order:

```text
DESIGN SYSTEM
      ↓
UI COMPONENT SYSTEM
      ↓
STATIC PUBLIC WEBSITE
      ↓
DATABASE
      ↓
ADMIN AUTH
      ↓
ADMIN CMS
      ↓
MEDIA + RESUME
      ↓
HOME BUILDER
      ↓
CONTACT / MESSAGES
      ↓
ANALYTICS ENGINE
      ↓
ANALYTICS DASHBOARD
      ↓
SUBSCRIBERS
      ↓
AVAILABILITY
      ↓
2D ANIMATION
      ↓
3D EXPERIENCE
      ↓
BOOT SEQUENCE
      ↓
POLISH
      ↓
SECURITY
      ↓
SEO / ACCESSIBILITY / PERFORMANCE
      ↓
VERCEL DEPLOYMENT
```

The critical principle is:

**Build a beautiful, professional website first. Then make it dynamic. Then add intelligence. Then add cinematic interaction.**

Do not use animation to hide poor UI.

---

# 63. FIRST CLAUDE CODE PROMPT

When starting the project, give Claude Code this instruction:

> Read the Master Implementation Specification completely.
>
> We are building the project from scratch. Do not implement the entire application in one step.
>
> Start with PHASE 0 only.
>
> Before changing files:
> 1. inspect the repository
> 2. confirm the current state
> 3. summarize the Phase 0 implementation plan
>
> Then implement Phase 0.
>
> After implementation:
> - run TypeScript checks
> - run lint
> - run the application
> - fix any issues
> - verify the design-system foundation
> - summarize changed files
> - list what remains for Phase 1
>
> Do not implement Phase 1 or later until explicitly requested.
>
> Follow the specification's non-negotiable rules exactly.
