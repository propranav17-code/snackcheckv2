
import { NutritionData } from '../types';

const mapNutriments = (n: any): NutritionData => ({
  calories_100g: n['energy-kcal_100g'] || n.energy_100g || 0,
  proteins_100g: n.proteins_100g || 0,
  sugars_100g: n.sugars_100g || 0,
  added_sugars_100g: n['added-sugars_100g'] || 0,
  fat_100g: n.fat_100g || 0,
  saturated_fat_100g: n['saturated-fat_100g'] || 0,
  carbohydrates_100g: n.carbohydrates_100g || 0,
  sodium_100g: n.sodium_100g || 0,
  fiber_100g: n.fiber_100g || 0,
  fullNutriments: n,
});

export const getProductByBarcode = async (barcode: string) => {
  try {
    const response = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`);
    const data = await response.json();

    if (data.status === 1 && data.product) {
      const p = data.product;
      return {
        productName: p.product_name || p.product_name_en,
        brand: p.brands,
        nutrition: mapNutriments(p.nutriments),
        nutriscore: p.nutriscore_grade,
        imageUrl: p.image_url
      };
    }
    return null;
  } catch (error) {
    console.error('OFF Barcode API Error:', error);
    return null;
  }
};

export const searchProductOnOFF = async (query: string) => {
  try {
    const response = await fetch(
      `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
        query
      )}&json=true&page_size=1`
    );
    const data = await response.json();

    if (data.products && data.products.length > 0) {
      const p = data.products[0];
      return {
        productName: p.product_name || p.product_name_en,
        brand: p.brands,
        nutrition: mapNutriments(p.nutriments),
        nutriscore: p.nutriscore_grade,
        imageUrl: p.image_url
      };
    }
    return null;
  } catch (error) {
    console.error('OFF Search API Error:', error);
    return null;
  }
};
