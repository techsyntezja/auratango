# Authentication email template

`verify-email.html` is the Supabase Auth OTP template. Keep `{{ .Token }}` intact; never replace it with a real code in source or preview files.

In project `ewxvrokvsijhgljxorha`, apply the HTML to Authentication → Email Templates → Confirm signup and Magic Link (the email OTP sign-in template). Subject: `Verify your AuraTango email`.

This is separate from the editable booking and payment templates in Backstage. GitHub/Vercel deployment alone does not update hosted Supabase Auth templates. Verify with a newly requested code after updating both hosted templates; do not reuse or publish a previous code.
