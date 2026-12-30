# Royal Stay Hotel Management Website 👑

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JAVASCRIPT-323330?style=for-the-badge&logo=javascript&logoColor=F7DF1E)
![SQL](https://img.shields.io/badge/MYSQL-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/GITHUB_PAGES-222222?style=for-the-badge&logo=githubpages&logoColor=white)

## What is this?

Royal Stay is a modern boutique hotel booking and management web platform designed to help hotels replace manual paper registers with conflict-free online reservations, digital GST invoices, guest accounts, and a complete admin dashboard.

View the [Live Demo](https://kaustubhbendre.github.io/Royal-Stay-Hotel-Management-Website-pbl/) · Read the [Project Report (PDF)](Royal%20Stay%20Hotel%20Management%20Website.pdf).

**This project is free and open-source under the MIT License.** You can fork or customize it for your own use. Please don't forget to leave a ⭐ if you like Royal Stay!

![Royal Stay Preview](assets/hero-lobby.jpg)

## Features

✅ Open source (MIT licensed — free to use and customize)  
✅ Luxury dark-gold responsive UI across desktop, tablet & mobile  
✅ Real-time room availability check with **automatic double-booking prevention**  
✅ Browse, search & filter rooms by category, price & guest capacity  
✅ Dynamic night-by-night pricing with automatic **12% GST calculation**  
✅ Instant printable **Booking Invoice / Receipt**  
✅ Guest accounts & **My Bookings** portal (view receipts & cancel eligible stays)  
✅ Full **Admin Panel**: Add / Edit / Delete rooms, manage check-ins/check-outs, view revenue KPIs, resolve guest inquiries & **Export Bookings CSV**  
✅ Normalized 3NF MySQL schema (`database/schema.sql`) with foreign keys, constraints & overlap query  
✅ Zero build tools or frameworks required — runs cleanly in any browser  

## Quick Demo Accounts

Use the quick-fill buttons inside **Sign In** (or type them manually):

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@royalstay.com` | `Admin123!` |
| **Guest** | `guest@royalstay.com` | `Guest123!` |

## Quick Setup

```bash
git clone https://github.com/kaustubhbendre/Royal-Stay-Hotel-Management-Website-pbl.git
cd Royal-Stay-Hotel-Management-Website-pbl
```

Open `index.html` in your browser (or launch via VS Code **Live Server**).

### Database Setup (Optional MySQL Backend)
Import the normalized schema and sample rooms into MySQL 8+:
```sql
SOURCE database/schema.sql;
```

## Project Structure

```text
Royal-Stay-Hotel-Management-Website-pbl/
├── index.html                                # Semantic SPA with Home, Rooms, About, Contact, Bookings & Admin
├── css/style.css                             # Luxury dark-gold responsive stylesheet + print invoice styles
├── js/data.js                                # Seed rooms/bookings/inquiries & localStorage persistence layer
├── js/app.js                                 # Booking overlap logic, GST math, auth, Admin CRUD & CSV export
├── database/schema.sql                       # Normalized MySQL 8+ schema with FKs & overlap query
├── assets/                                   # Hotel & suite photography
├── .github/workflows/pages.yml               # Automatic GitHub Pages deployment
└── Royal Stay Hotel Management Website.pdf   # Original PBL Project Report
```

## Author

**Kaustubh Bendre** — B.Sc. IT (3rd Year, 6th Semester), University of Mumbai  
[GitHub](https://github.com/kaustubhbendre) · [LinkedIn](https://www.linkedin.com/in/kaustubh-bendre-47b0502a9/) · [Portfolio](https://kaustubhbendre.github.io/devdeck-portfolio/)

## License

This project is licensed under the [MIT License](LICENSE).
