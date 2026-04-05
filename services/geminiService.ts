/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { GoogleGenAI, Type } from "@google/genai";
import { AIGoal, BuildingType, Resources, Grid, NewsItem } from "../types";
import { BUILDINGS } from "../constants";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const modelId = 'gemini-2.5-flash';

// --- Goal Generation ---

const goalSchema = {
  type: Type.OBJECT,
  properties: {
    description: {
      type: Type.STRING,
      description: "A short, creative description of the goal from the perspective of the tribal council or citizens.",
    },
    targetType: {
      type: Type.STRING,
      enum: ['food', 'wood', 'gold', 'building_count'],
      description: "The resource or metric to track.",
    },
    targetValue: {
      type: Type.INTEGER,
      description: "The target numeric value to reach.",
    },
    buildingType: {
      type: Type.STRING,
      enum: [BuildingType.TownCenter, BuildingType.Barracks, BuildingType.Farm, BuildingType.GoldMine, BuildingType.LumberCamp],
      description: "Required if targetType is building_count.",
    },
    reward: {
      type: Type.OBJECT,
      properties: {
        food: { type: Type.INTEGER },
        wood: { type: Type.INTEGER },
        gold: { type: Type.INTEGER },
      },
      description: "Resource reward for completion.",
    },
  },
  required: ['description', 'targetType', 'targetValue', 'reward'],
};

export const generateCityGoal = async (resources: Resources, grid: Grid): Promise<AIGoal | null> => {
  // Count buildings
  const counts: Record<string, number> = {};
  grid.flat().forEach(tile => {
    counts[tile.buildingType] = (counts[tile.buildingType] || 0) + 1;
  });

  const context = `
    Current Resources:
    Food: ${resources.food}
    Wood: ${resources.wood}
    Gold: ${resources.gold}
    Buildings: ${JSON.stringify(counts)}
    Building Costs/Production: ${JSON.stringify(
      Object.values(BUILDINGS).filter(b => b.type !== BuildingType.None).map(b => ({type: b.type, costs: b.costs, production: b.production}))
    )}
  `;

  const prompt = `You are the Tribal Advisor for an ancient simulation game. Based on the current resources, generate a challenging but achievable short-term goal for the player to help the tribe grow. Return JSON.`;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: `${context}\n${prompt}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: goalSchema,
        temperature: 0.7,
      },
    });

    if (response.text) {
      const goalData = JSON.parse(response.text) as Omit<AIGoal, 'completed'>;
      return { ...goalData, completed: false };
    }
  } catch (error) {
    console.error("Error generating goal:", error);
  }
  return null;
};

// --- News Feed Generation ---

const newsSchema = {
  type: Type.OBJECT,
  properties: {
    text: { type: Type.STRING, description: "A one-sentence news headline representing life in the ancient village." },
    type: { type: Type.STRING, enum: ['positive', 'negative', 'neutral'] },
  },
  required: ['text', 'type'],
};

export const generateNewsEvent = async (resources: Resources, recentAction: string | null, difficultyLevel: number): Promise<NewsItem | null> => {
  const context = `Village Resources - Food: ${resources.food}, Wood: ${resources.wood}, Gold: ${resources.gold}. Difficulty Level: ${difficultyLevel}. ${recentAction ? `Recent Action: ${recentAction}` : ''}`;
  const prompt = "Generate a very short, ancient-sim-style news headline based on the village state. If difficulty is high, mention the rising threats or the need for more soldiers. Can be funny, cynical, or celebratory.";

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: `${context}\n${prompt}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: newsSchema,
        temperature: 1.1,
      },
    });

    if (response.text) {
      const data = JSON.parse(response.text);
      return {
        id: Date.now().toString() + Math.random(),
        text: data.text,
        type: data.type,
      };
    }
  } catch (error) {
    console.error("Error generating news:", error);
  }
  return null;
};
