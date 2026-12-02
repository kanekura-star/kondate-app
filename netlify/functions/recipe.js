exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "GEMINI_API_KEY が設定されていません" })
    };
  }

  try {
    const { ingredients = [], mood = "すべて", mode = "any" } = JSON.parse(event.body || "{}");

    const modeInstruction = {
      any: "選んだ食材の一部だけでも作れる、気楽で美味しいおすすめ献立を3〜4案作ってください。",
      addon: "選んだ食材を活かしつつ、身近な食材を1〜2品ちょい足しして完成する献立を3〜4案作ってください。ちょい足し食材を分かりやすく含めてください。",
      all: "選んだ食材をできるだけすべて（100%目標）材料と手順に組み込んだ献立を3〜4案作ってください。難しい場合も使った食材を明記してください。"
    }[mode] || "選んだ食材を活かした献立を3〜4案作ってください。";

    const prompt = [
      "あなたは家庭料理のプロです。以下の条件で献立を提案してください。",
      `選択食材: ${ingredients.join("、") || "おまかせ"}`,
      `気分・条件: ${mood}`,
      `提案方針: ${modeInstruction}`,
      "味付けは醤油炒め・ポン酢・チーズ・味噌炒めばかりに偏らず、蒸し物、あんかけ、和え物、スープ、焼き物などバリエーション豊かにしてください。",
      "必ず次のJSON配列形式のみで出力してください（マークダウン記法や説明文は不要）:",
      '[{"title":"料理名","style":"炒め物|蒸し煮|汁気あり|焼き物","moodTag":"時短","summary":"見た目や味のひとこと","tip":"調理のコツ","usedIngredients":["食材1"],"addonIngredients":["追加食材"],"ingredients":[{"name":"材料名","amount":"分量","steps":"1.2"}],"steps":["手順1","手順2"]}]'
    ].join("\n");

    const endpoint =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" +
      encodeURIComponent(apiKey);

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json"
        }
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        statusCode: res.status,
        body: JSON.stringify({ error: "Gemini API エラー", detail: errText })
      };
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
    const recipes = JSON.parse(rawText);

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipes })
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "サーバー処理エラー", detail: String(err) })
    };
  }
};