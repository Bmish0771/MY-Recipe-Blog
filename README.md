# The Editorial Journal — Bharat Mishra

Static editorial website. Original uploaded files remain in the repository root, outside the deployment folder. Preview by opening site/index.html or serving site with python -m http.server --directory site 8000.

## Deploy
Import this GitHub repository into Netlify, authorize only this repository, select main as production branch, and use site as publish directory with no build command. Review the deploy preview before merging. Configure a custom domain and add canonical URLs, social preview image and sitemap once the domain is known. Submit sitemap to Google Search Console.

## Authentication and publishing
Readers request static HTML/CSS over HTTPS; no accounts, sessions, cookies or database are required. Editors authenticate to GitHub using their own accounts and authorized integrations. Prepare changes on a branch, review the pull request, then merge approved content to main. Netlify's authorized GitHub integration builds the site from main. There is no custom login or token endpoint. Enable GitHub MFA, least-privilege integration permissions, and branch protection where supported. Never commit tokens, passwords or confidential material to this public repository. The GitHub connection and Netlify manage their own credentials; no token is needed by browser code. Revoke unused integrations through their respective account settings.

## Editorial review
Starter essay and recipe are draft content for owner review. No independent media claims are made. Add only approved images and verified awards. Public repository branches are visible before merge; use a private workspace for confidential drafts.
