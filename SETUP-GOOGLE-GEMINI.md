# Parent Setup: Google Account + Gemini

## Important distinction

A Google login does **not** automatically provide Gemini API access. Google login identifies the parent. Gemini access still needs a Google Cloud/Firebase project with AI Logic enabled. SparkForge uses one Firebase project to join those pieces safely.

Do not put a Gemini API key or service-account JSON in this browser app.

## 1. Create the Firebase project

1. Open https://console.firebase.google.com/
2. Create a project.
3. Add a **Web app** to the project.
4. Copy the Web app's Firebase configuration object. It contains fields such as `apiKey`, `authDomain`, `projectId` and `appId`.

Firebase's ordinary web configuration identifies the project. It is not a service-account secret. Security still comes from Authentication, Firestore Security Rules and App Check.

## 2. Enable Google Authentication

1. In Firebase Console, open **Authentication**.
2. Click **Get started**.
3. Open **Sign-in method**.
4. Enable **Google**.
5. Add the deployed SparkForge domain to **Authorized domains**. Keep `localhost` for local testing.

## 3. Create Cloud Firestore

1. Open **Firestore Database**.
2. Create the database.
3. Deploy the included `firestore.rules` before using cloud saves with a child.

With Firebase CLI installed, from this folder:

```text
firebase login
firebase use --add
firebase deploy --only firestore:rules
```

The supplied rule only permits an authenticated user to access `users/{their uid}/projects/*`.

## 4. Enable Firebase AI Logic

1. In Firebase Console, open **AI Logic**.
2. Choose the **Gemini Developer API** backend.
3. Complete the guided setup.
4. Keep the default world model in SparkForge unless you know why you are changing it.

SparkForge currently offers:

- Gemini 3.7 Flash for structured world plans.
- Gemini 3.1 Pro Preview as a slower planning option (billing required).
- Gemini 3.5 Flash Lite as a cheaper/lighter option.
- Gemini 3.1 Flash Image for cover art.

Image generation requires a Firebase Blaze billing plan. Set budget alerts and quotas before giving the feature to a child.

## 5. Configure App Check

For a deployed web app:

1. Open **App Check** in Firebase Console.
2. Register the web app with **reCAPTCHA Enterprise**.
3. Copy the reCAPTCHA Enterprise site key. Do **not** add `localhost` to the production reCAPTCHA key.
4. Enforce App Check for Firebase AI Logic after testing.
5. Consider enforcing it for Firestore as well.

For localhost testing:

1. In SparkForge Parent Settings, enable **Local App Check debug mode**.
2. Open the browser developer console.
3. Copy the App Check debug token printed by Firebase.
4. Register that token under App Check's debug-token management.
5. Never enable debug mode on the deployed production site.

## 6. Enter the settings in SparkForge

1. Start SparkForge with `Start SparkForge.bat`.
2. Open **Parent** → **Parent settings**.
3. Paste the Firebase Web configuration JSON.
4. Paste the App Check reCAPTCHA Enterprise site key.
5. Optionally set a 4–8 digit local parent PIN.
6. Click **Save and connect**.
7. Click **Sign in with Google** and choose the parent account.

The PIN is only a child-deterrent on that device. It is not real account security.

## 7. Test before handing it over

1. Create a small world.
2. Save it to Google cloud.
3. Reload SparkForge and load the cloud copy.
4. Ask Gemini to create a quest.
5. Confirm App Check requests succeed.
6. Confirm a signed-out browser cannot read the Firestore documents.
7. Set Firebase/Google Cloud budget alerts and usage limits.

## Hosting

The included `firebase.json` can deploy the folder to Firebase Hosting. A dedicated deployed domain gives Google Auth and App Check a normal secure origin.

```text
firebase deploy --only hosting,firestore:rules
```

Before deploying, remove test exports and anything else you do not want hosted, or adjust the `ignore` list in `firebase.json`.
