# BADHON UFTB — Blood Donor Directory

A production-ready blood donor directory platform for University of Frontier Technology (UFTB) and the wider Dhaka community.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router) |
| Database | PostgreSQL via Supabase |
| Backend | Supabase (Auth, Storage, RLS) |
| Styling | Tailwind CSS + Claymorphism |
| Hosting | Vercel (frontend) + Supabase (backend) |

---

## Setup Instructions

### 1. Clone & Install

```bash
git clone <your-repo>
cd badhon-uftb
npm install
```

### 2. Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Copy your Project URL and anon key from **Settings → API**
3. Copy your service role key from the same page

### 3. Configure Environment Variables

```bash
cp .env.local.example .env.local
```

Fill in your `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJxxx...
SUPABASE_SERVICE_ROLE_KEY=eyJxxx...
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_VARSITY_EMAIL_DOMAIN=uap-bd.edu
```

### 4. Run the Database Schema

1. Open your Supabase project dashboard
2. Go to **SQL Editor**
3. Paste the entire contents of `lib/schema.sql` and run it

### 5. Create Storage Bucket

1. In Supabase, go to **Storage**
2. Create a new bucket named `donor-pictures`
3. Set it to **Public**
4. Add a policy allowing authenticated users to upload to their own folder:
   - Policy name: `Donors can upload own picture`
   - Operation: INSERT
   - Expression: `(auth.uid())::text = (storage.foldername(name))[1]`

### 6. Create Your First Admin User

1. Register normally through the app at `/auth/register`
2. Verify your email
3. In Supabase SQL Editor, run:
```sql
UPDATE profiles SET role = 'admin' WHERE user_id = (
  SELECT id FROM auth.users WHERE email = 'your@email.com'
);
```
4. Enable MFA for your admin account in Supabase Auth settings for 2FA

### 7. Configure Supabase Auth

1. In Supabase → **Authentication → Settings**:
   - Enable **Email confirmations**
   - Set Site URL to your domain (or `http://localhost:3000` for dev)
   - Add redirect URLs: `http://localhost:3000/**` and your production URL

### 8. Run Development Server

```bash
npm run dev
```

Visit `http://localhost:3000`

---

## Deploying to Vercel

1. Push your code to GitHub
2. Import project in [vercel.com](https://vercel.com)
3. Add all environment variables from `.env.local`
4. Deploy!

Remember to update your Supabase Auth redirect URLs to include your Vercel domain.

---

## Project Structure

```
badhon-uftb/
├── app/
│   ├── page.tsx                  # Homepage
│   ├── donors/page.tsx           # All donors
│   ├── available/page.tsx        # Available donors
│   ├── request/page.tsx          # Blood request form
│   ├── credits/page.tsx          # Credits page
│   ├── donor/[id]/page.tsx       # Donor profile
│   ├── auth/
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   └── verify-email/page.tsx
│   └── admin/
│       ├── layout.tsx            # Admin sidebar layout
│       ├── dashboard/page.tsx    # Stats & overview
│       ├── donors/page.tsx       # Manage donors
│       ├── patients/page.tsx     # Manage patients
│       ├── requests/page.tsx     # Blood requests
│       └── credits/page.tsx     # Manage credits
├── components/
│   ├── layout/Navbar.tsx
│   ├── layout/Footer.tsx
│   ├── donor/DonorCard.tsx
│   └── shared/
│       ├── SearchFilterBar.tsx
│       └── ShareModal.tsx
├── lib/
│   ├── supabase/client.ts        # Browser client
│   ├── supabase/server.ts        # Server client + admin client
│   ├── schema.sql                # Complete DB schema
│   └── utils.ts                  # Helpers & utilities
├── types/index.ts                # TypeScript types
└── middleware.ts                 # Route protection
```

---

## Key Features

- **Public donor directory** — searchable by name and blood group
- **Available donors filter** — automatically shows only donors eligible (90+ days since last donation)
- **Donor profiles** — with WhatsApp, Facebook & copy-link sharing
- **Blood request form** — for seekers who can't find their blood group
- **Admin dashboard** — stats, pending approvals, donor management
- **Admin patient records** — internal record keeping
- **Admin blood requests** — review and consult with requesters
- **Credits page** — honor contributors
- **Role-based auth** — donors vs admins with Supabase RLS
- **Email verification** — donors must verify before activation
- **Admin 2FA** — via Supabase Auth MFA

---

## Future Enhancements (Mobile App)

The Flutter mobile app will use the same Supabase backend. Key packages:
- `supabase_flutter` for auth and database
- Same RLS policies apply automatically
