import { GoogleGenerativeAI } from '@google/generative-ai';
import { NextRequest, NextResponse } from 'next/server';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(request: NextRequest) {
  try {
    const { prompt, systemMessage, temperature = 0.7, maxOutputTokens = 512, context = [] } = await request.json();

    if (!prompt || typeof prompt !== 'string') {
      return NextResponse.json({ error: 'Prompt is required and must be a string' }, { status: 400 });
    }

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json({ error: 'GEMINI_API_KEY is not configured' }, { status: 500 });
    }

    const model = genAI.getGenerativeModel({ model: "gemini-1.5-pro" });

    const chatParts = [];

    if (systemMessage) {
      chatParts.push({ role: 'system', parts: [{ text: systemMessage }] });
    }

    if (context.length) {
      chatParts.push(...context);
    }

    chatParts.push({ role: 'user', parts: [{ text: prompt }] });

    const result = await model.generateContent({
      contents: chatParts,
      generationConfig: {
        temperature,
        maxOutputTokens,
      },
    });

    const response = await result.response;
    const text = response.text();

    return NextResponse.json({
      response: text,
      success: true,
    });

  } catch (error) {
    console.error('Error calling Gemini API:', error);

    return NextResponse.json(
      {
        error: 'Failed to generate response from Gemini',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
