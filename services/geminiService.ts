
import { GoogleGenAI, Type } from "@google/genai";
import { ProductIdentity, NutritionData, GoalPreference, HealthGrade } from "../types";

const getAI = () => new GoogleGenAI({ apiKey: (process.env.API_KEY || '').trim() });

export const identifyProductFromImage = async (base64Image: string): Promise<ProductIdentity & { isWholeFood?: boolean } | null> => {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
          { text: 'Analyze this image. If it is a fresh whole food (like a fruit or vegetable), set "brand" to "Fresh Produce" and "isWholeFood" to true. If it is packaged, identify the BRAND and PRODUCT NAME. Return as JSON.' }
        ],
      },
      config: {
        thinkingConfig: { thinkingBudget: 4000 },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            brand: { type: Type.STRING },
            productName: { type: Type.STRING },
            isWholeFood: { type: Type.BOOLEAN }
          },
          required: ["brand", "productName"]
        }
      }
    });
    const result = JSON.parse(response.text || '{}');
    return result.brand && result.productName ? result : null;
  } catch (error) {
    console.error('Gemini Identification Error:', error);
    return null;
  }
};

export const extractBarcodeFromImage = async (base64Image: string): Promise<string | null> => {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
          { text: 'Locate the barcode (UPC, EAN, or GTIN) in this image. Return ONLY the numeric value as a JSON object with a "barcode" field. If no barcode is visible, return an empty string for the barcode.' }
        ],
      },
      config: {
        thinkingConfig: { thinkingBudget: 4000 },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            barcode: { type: Type.STRING }
          },
          required: ["barcode"]
        }
      }
    });
    const result = JSON.parse(response.text || '{}');
    return result.barcode || null;
  } catch (error) {
    console.error('Gemini Barcode Extraction Error:', error);
    return null;
  }
};

export const extractNutritionFromImage = async (base64Image: string, isWholeFood?: boolean): Promise<NutritionData | null> => {
  const ai = getAI();
  try {
    const prompt = isWholeFood
      ? `This is a fresh whole food (fruit/vegetable/grain). Provide standard nutritional values per 100g. IMPORTANT: Set "added_sugars_100g" to 0 always for whole foods. Focus on "sugars_100g" for natural sugars.`
      : `PRECISION NUTRITION EXTRACTION (per 100g). 
         Extract the following with extreme care:
         1. "calories_100g": Total Energy/Calories.
         2. "proteins_100g": Total Protein.
         3. "sugars_100g": Total Sugars.
         4. "added_sugars_100g": Specifically look for "Includes Xg Added Sugars". If not found or 0, return 0.
         5. "fat_100g": Total Fat.
         6. "saturated_fat_100g": Saturated Fat.
         7. "carbohydrates_100g": Total Carbohydrates.
         8. "sodium_100g": Sodium.
         9. "fiber_100g": Fiber.
         
         Return as strict JSON.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
          { text: prompt }
        ],
      },
      config: {
        thinkingConfig: { thinkingBudget: 4000 },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            calories_100g: { type: Type.NUMBER },
            proteins_100g: { type: Type.NUMBER },
            sugars_100g: { type: Type.NUMBER },
            added_sugars_100g: { type: Type.NUMBER },
            fat_100g: { type: Type.NUMBER },
            saturated_fat_100g: { type: Type.NUMBER },
            carbohydrates_100g: { type: Type.NUMBER },
            sodium_100g: { type: Type.NUMBER },
            fiber_100g: { type: Type.NUMBER }
          },
          required: ["calories_100g", "proteins_100g", "sugars_100g", "added_sugars_100g"]
        }
      }
    });

    const text = response.text;
    if (!text) return null;

    const result = JSON.parse(text);
    console.log('Gemini Extracted Data:', result);
    return result as NutritionData;
  } catch (error) {
    console.error('Gemini Nutrition Extraction Error:', error);
    return null;
  }
};

export const researchProductHealthiness = async (brand: string, productName: string): Promise<string> => {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          {
            text: `Research the healthiness of "${brand} ${productName}". 
                             Provide a concise, expert health estimation (2-3 sentences). 
                             Mention if it is generally considered "Good", "Bad", or "Mixed" and why (e.g., Ultra-processed, deceptive labeling, or high hidden sugars). 
                             Keep it professional and helpful.` }
        ]
      },
      config: {
        thinkingConfig: { thinkingBudget: 4000 }
      }
    });
    return response.text || "No research data available.";
  } catch (error) {
    console.error('Gemini Research Error:', error);
    return "Could not complete web research at this time.";
  }
};

export const analyzeHealthiness = (nutrition: NutritionData, isWholeFood?: boolean, goal?: GoalPreference) => {
  const highlights: string[] = [];
  let score = 0;

  const addedSugar = nutrition.added_sugars_100g || 0;
  const totalSugar = nutrition.sugars_100g || 0;
  const satFat = nutrition.saturated_fat_100g || 0;
  const sodium = nutrition.sodium_100g || 0;
  const calories = nutrition.calories_100g || 0;
  const fiber = nutrition.fiber_100g || 0;
  const protein = nutrition.proteins_100g || 0;

  if (isWholeFood) {
    highlights.push("Natural whole food: High bio-availability");
    if (fiber > 3) highlights.push("Good source of fiber");

    if (goal === 'mindful' && totalSugar > 15) {
      highlights.push("Naturally high in sugar - enjoy in portions");
    } else {
      highlights.push("Nutrient-dense whole food");
    }
    return { grade: HealthGrade.HEALTHY, highlights };
  }

  // SUGAR LOGIC: Stricter checks for added and total sugars
  if (addedSugar > 15) {
    highlights.push("Very high added sugar content");
    score += 5;
  } else if (addedSugar > 5) {
    highlights.push("Contains added sugars");
    score += 2;
  } else if (totalSugar > 20 && !isWholeFood) {
    // Fallback: If added sugar info is missing but total sugar is very high
    highlights.push("Highly concentrated total sugars");
    score += 4;
  } else if (totalSugar > 10 && fiber < 2) {
    highlights.push("High sugar with low fiber buffer");
    score += 2;
  }

  // FAT LOGIC
  if (satFat > 7) { highlights.push("High saturated fat"); score += 4; }
  else if (satFat > 3) { highlights.push("Moderate saturated fat"); score += 1; }

  // SODIUM LOGIC
  if (sodium > 0.8) { highlights.push("Very high sodium level"); score += 4; }
  else if (sodium > 0.4) { highlights.push("Moderate sodium content"); score += 2; }

  // CALORIE LOGIC
  if (calories > 400) { highlights.push("High calorie density"); score += 3; }
  else if (calories > 250) { highlights.push("Moderate energy content"); score += 1; }

  // POSITIVE REINFORCEMENTS
  if (protein > 12) { highlights.push("High protein content"); score -= 2; }
  if (fiber > 5) { highlights.push("High fiber content"); score -= 2; }

  // Final Grade Determination
  let grade: HealthGrade;
  if (score <= 1) grade = HealthGrade.HEALTHY;
  else if (score <= 5) grade = HealthGrade.OKAY;
  else grade = HealthGrade.CAUTION;

  return { grade, highlights };
};
