# 🍿 SnackCheck - Smart Nutrition AI Analyzer

SnackCheck is a high-performance, AI-driven nutritional analyzer that turns your camera into a health expert. Using **Gemini-3-Flash-Preview**, it extracts precise nutritional data from food labels, provides deep web research insights, and suggests healthier alternatives.

## ✨ Key Features

- **🔍 Smart Identification**: Instantly identifies products and separates whole foods from processed items.
- **📊 Precise Nutrition Facts**: Extracts Calories, Sugars, Protein, Fat, Sodium, and Fiber with high accuracy.
- **🧬 Deep AI Research**: Researches every product on the web to provide an expert health estimation.
- **🕵️ Accuracy Boost**: A "Check Nutrition Table" mode specifically optimized for reading nutrient labels.
- **📜 Full Data Table**: Access every available nutrient found in the Open Food Facts database.
- **📱 Mobile Optimized**: Fully responsive UI with PWA-like smooth transitions and camera integration.

## 🚀 Quick Launch (Vercel)

The fast way to make this live for everyone:

1. **GitHub**: Upload these files to a new GitHub repository.
2. **Deploy**: Connect your repo to [Vercel](https://vercel.com).
3. **Environment**: Add `GEMINI_API_KEY` in the Vercel Settings -> Environment Variables.
4. **Done**: Your app is live!

## 🛠️ Local Development

```bash
# Install dependencies
npm install

# Run the secure mobile-ready dev server
npm run dev
```

## 🔒 Security
Your API keys are stored securely in `.env.local` and are never committed to version control.
