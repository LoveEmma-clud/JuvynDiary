# Repository and administrator security

## Protect the official source
The application cannot technically prevent someone from forking this public repository and modifying their own copy. The official repository must be protected through GitHub account and repository controls.

After the initial feature pull request is reviewed:
1. Open Settings → Branches (or Rules → Rulesets) for the repository.
2. Add a ruleset targeting `main`.
3. Require pull requests before merging.
4. Require review from Code Owners. The `.github/CODEOWNERS` file names `@LoveEmma-clud` as owner.
5. Require the successful `Check JuvynDiary web app` status check.
6. Block force pushes and deletion of `main`.
7. Enable two-factor authentication or a passkey on the GitHub account.

The available GitHub integration can read and write repository files, but it cannot change all repository security settings in this session. The owner must apply the ruleset in GitHub Settings.

## App administrator verification
The Supabase schema includes a server-side helper that recognizes the confirmed account email `emmamaker659@gmail.com`. It is a foundation for future app-only administrator operations. It does not gate GitHub commits or prevent forks. Do not claim that an email code inside the app protects the source repository.

For code changes to the official repository, GitHub branch protection and owner review are the actual enforcement point. An email verification code cannot be inserted into GitHub's native source-control permission system by editing the app.
