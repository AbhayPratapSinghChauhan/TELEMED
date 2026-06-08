const User = require('../models/User');
const Prescription = require('../models/Prescription');
const MedicalHistory = require('../models/MedicalHistory');

function normalizeText(text) {
  return String(text || '').trim();
}

const MAPPED_PRESCRIPTIONS = [
  {
    id: 'cold',
    diagnosis: 'Common Cold & Cough / सामान्य सर्दी और खांसी',
    keywords: ['cold', 'cough', 'flu', 'runny nose', 'sore throat', 'congestion', 'जुकाम', 'खांसी', 'खराश', 'नाक बहना', 'सर्दी'],
    medications: [
      { name: 'Cetirizine 10mg', dosage: '1 tablet', frequency: 'Daily (night)', duration: '3 days', instructions: 'For runny nose & allergy / बहती नाक के लिए' },
      { name: 'Dextromethorphan Syrup', dosage: '10 ml', frequency: 'Thrice daily', duration: '3 days', instructions: 'After meals for cough relief / भोजन के बाद खांसी से राहत के लिए' }
    ],
    notesEn: 'Keep warm, drink warm fluids, and rest. Avoid cold water.',
    notesHi: 'गर्म कपड़े पहनें, गुनगुना पानी पिएं और आराम करें। ठंडे पानी से बचें।'
  },
  {
    id: 'fever',
    diagnosis: 'Mild Fever & Headache / हल्का बुखार और सिरदर्द',
    keywords: ['fever', 'headache', 'body ache', 'temp', 'temperature', 'बुखार', 'सिरदर्द', 'बदन दर्द', 'तापमान', 'तपमान'],
    medications: [
      { name: 'Paracetamol 650mg', dosage: '1 tablet', frequency: 'Thrice daily', duration: '3 days', instructions: 'Take after meals if temperature is high / बुखार होने पर भोजन के बाद लें' }
    ],
    notesEn: 'Monitor temperature. Drink plenty of water. Rest.',
    notesHi: 'तापमान की निगरानी करें। खूब पानी पिएं। आराम करें।'
  },
  {
    id: 'acidity',
    diagnosis: 'Acidity & Indigestion / एसिडिटी और अपच',
    keywords: ['acidity', 'gas', 'heartburn', 'indigestion', 'stomach ache', 'stomach pain', 'एसिडिटी', 'गैस', 'अपच', 'पेट दर्द', 'पेट में जलन'],
    medications: [
      { name: 'Pantoprazole 40mg', dosage: '1 tablet', frequency: 'Daily (morning)', duration: '5 days', instructions: 'Take 30 mins before breakfast on empty stomach / सुबह खाली पेट नाश्ते से 30 मिनट पहले लें' }
    ],
    notesEn: 'Avoid spicy and oily foods. Do not lie down immediately after meals.',
    notesHi: 'मसालेदार और तैलीय भोजन से बचें। भोजन के तुरंत बाद न लेटें।'
  },
  {
    id: 'diarrhea',
    diagnosis: 'Acute Diarrhea / तीव्र दस्त',
    keywords: ['diarrhea', 'loose motion', 'watery stool', 'stomach upset', 'दस्त', 'पेट खराब', 'लूज मोशन'],
    medications: [
      { name: 'ORS (Oral Rehydration Salts)', dosage: '1 sachet in 1L water', frequency: 'Drink throughout the day', duration: '2 days', instructions: 'Sip continuously to prevent dehydration / निर्जलीकरण से बचने के लिए लगातार पीते रहें' },
      { name: 'Loperamide 2mg', dosage: '1 tablet', frequency: 'After loose stool', duration: '2 days', instructions: 'Take only after loose motion, max 4/day / दस्त होने पर ही लें, अधिकतम 4/दिन' }
    ],
    notesEn: 'Stay hydrated. Eat light foods like banana, rice, and curd.',
    notesHi: 'शरीर में पानी की कमी न होने दें। हल्का भोजन जैसे केला, चावल और दही लें।'
  }
];

function looksLikeEmergency(text) {
  const t = text.toLowerCase();
  const triggers = [
    'chest pain',
    'shortness of breath',
    'difficulty breathing',
    'fainting',
    'unconscious',
    'severe bleeding',
    'stroke',
    'slurred speech',
    'one-sided weakness',
    'seizure',
    'suicidal',
    'overdose'
  ];
  return triggers.some(k => t.includes(k));
}

// Detect active condition from message logs
function detectActiveCondition(messages) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const content = messages[i].content.toLowerCase();
    for (const item of MAPPED_PRESCRIPTIONS) {
      if (item.keywords.some(k => content.includes(k))) {
        return item.id;
      }
    }
  }
  return null;
}

// Call real Gemini API
async function callGemini(messagesHistory, isHindi) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const models = ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-2.0-flash-lite'];

  // Map roles: 'assistant' -> 'model'
  const contents = messagesHistory.map(msg => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }]
  }));

  const systemInstructionText = 
    "You are a professional, empathetic AI Health Assistant. Help the patient with triage advice and prescription suggestions. " +
    `Output your reply in the language the user is speaking (${isHindi ? 'Hindi' : 'English'}). ` +
    "If the patient describes symptoms of a common mild illness (like common cold, cough, mild fever, headache, body ache, acidity, gas, indigestion, mild diarrhea) and it is safe, you can suggest a basic prescription. " +
    "To suggest a prescription, you MUST append a structured JSON block at the very end of your reply inside triple backticks like this:\n" +
    "```json\n" +
    "{\n" +
    "  \"create_prescription\": true,\n" +
    "  \"diagnosis\": \"Diagnosis in English & Hindi\",\n" +
    "  \"medications\": [\n" +
    "    { \"name\": \"Medicine Name\", \"dosage\": \"e.g. 1 tablet\", \"frequency\": \"e.g. Daily (night)\", \"duration\": \"e.g. 3 days\", \"instructions\": \"instructions\" }\n" +
    "  ],\n" +
    "  \"notes\": \"Advice notes\"\n" +
    "}\n" +
    "```\n" +
    "Make sure the medications and diagnosis are accurate and safe for a virtual assistant. If the symptoms indicate an emergency (like chest pain, severe breathing trouble), recommend immediate ER visit and DO NOT output a prescription.";

  const payload = {
    contents,
    systemInstruction: {
      parts: [{ text: systemInstructionText }]
    }
  };

  for (const model of models) {
    try {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const res = await fetch(geminiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const data = await res.json();
        const textResponse = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (textResponse) {
          console.log(`✅ Gemini call succeeded using model: ${model}`);
          return textResponse;
        }
      } else {
        const errorBody = await res.text().catch(() => 'No body');
        console.warn(`Gemini API returned status ${res.status} for model ${model}:`, errorBody);
      }
    } catch (err) {
      console.error(`Gemini API request failed for model ${model}:`, err);
    }
  }

  return null;
}

async function buildPreliminaryGuidance(userText, userId, conversationHistory = []) {
  const text = normalizeText(userText);
  const isHindi = /[\u0900-\u097F]/.test(text) || (conversationHistory.length > 0 && /[\u0900-\u097F]/.test(conversationHistory[0].content));

  if (!text) {
    return {
      reply: isHindi
        ? 'कृपया मुझे अपने लक्षण बताएं, जैसे वे कब से हो रहे हैं, आपकी उम्र, और कोई दवा जो आप अभी ले रहे हैं।'
        : 'Tell me your symptoms, how long they have been happening, your age, any known conditions, and any medicines you are taking.',
      recommendDoctor: false,
      urgent: false
    };
  }

  // 1. Try real Gemini API first if configured
  if (process.env.GEMINI_API_KEY) {
    const fullHistory = [...conversationHistory, { role: 'user', content: text }];
    const geminiReply = await callGemini(fullHistory, isHindi);
    if (geminiReply) {
      let finalReply = geminiReply;
      
      // Parse out prescription JSON block if present
      const jsonMatch = geminiReply.match(/```json\s*([\s\S]*?)\s*```/);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[1]);
          if (parsed.create_prescription && parsed.medications && parsed.diagnosis) {
            // Find AI Doctor
            const aiDoctor = await User.findOne({ email: 'ai.assistant@telemed.com' });
            if (aiDoctor && userId) {
              const prescription = new Prescription({
                patient: userId,
                doctor: aiDoctor._id,
                medications: parsed.medications,
                diagnosis: parsed.diagnosis,
                notes: parsed.notes || '',
                status: 'active'
              });
              await prescription.save();

              await MedicalHistory.create({
                patient: userId,
                entryType: 'prescription',
                prescription: prescription._id,
                title: 'AI Assistant Prescription',
                summary: parsed.diagnosis,
                occurredAt: new Date(),
                createdBy: aiDoctor._id
              }).catch(() => null);
            }
          }
        } catch (e) {
          console.error('Failed to parse Gemini prescription JSON:', e);
        }
        
        // Remove the raw JSON block from user reply to keep UI clean
        finalReply = geminiReply.replace(/```json\s*[\s\S]*?\s*```/, '').trim();
      }

      return {
        reply: finalReply,
        recommendDoctor: true,
        urgent: looksLikeEmergency(text)
      };
    }
  }

  // 2. Context-aware Intelligent Fallback Mock Chatbot
  const lowerText = text.toLowerCase();
  
  // Emergency check
  const urgent = looksLikeEmergency(text);
  if (urgent) {
    return {
      reply: isHindi
        ? 'आपके द्वारा बताए गए कुछ लक्षण गंभीर हो सकते हैं। कृपया तुरंत चिकित्सा सहायता लें या स्थानीय आपातकालीन सेवाओं को कॉल करें।'
        : 'Some symptoms you mentioned can be urgent. Please seek immediate medical care or call local emergency services.',
      recommendDoctor: true,
      urgent: true
    };
  }

  // Greeting check
  const greetings = ['hello', 'hi', 'namaste', 'hey', 'good morning', 'good afternoon', 'नमस्ते', 'हेलो', 'हाय', 'प्रणाम'];
  const isGreeting = greetings.some(g => lowerText.includes(g)) && text.split(/\s+/).length <= 4;
  if (isGreeting) {
    return {
      reply: isHindi
        ? 'नमस्ते! मैं आपका एआई स्वास्थ्य सहायक हूँ। आप कैसे हैं? कृपया मुझे अपने लक्षणों (जैसे: बुखार, सिरदर्द, सर्दी, गैस) के बारे में बताएं ताकि मैं आपकी सहायता कर सकूँ और आवश्यकतानुसार दवा लिख सकूँ।'
        : 'Hello! I am your AI Health Assistant. How can I help you today? Please describe your symptoms (e.g., fever, cold, acidity, diarrhea) so I can guide you and write a prescription if appropriate.',
      recommendDoctor: false,
      urgent: false
    };
  }

  // Thanks check
  const thanksKeywords = ['thank', 'thanks', 'shukriya', 'dhanyawad', 'धन्यवाद', 'शुक्रिया', 'थैंक्स'];
  const isThanks = thanksKeywords.some(t => lowerText.includes(t)) && text.split(/\s+/).length <= 3;
  if (isThanks) {
    return {
      reply: isHindi
        ? 'आपका स्वागत है! अपना ख्याल रखें और शीघ्र स्वस्थ होने की कामना करता हूँ। यदि कोई और लक्षण हो तो अवश्य बताएं।'
        : "You're welcome! Take care of yourself, and I wish you a speedy recovery. Let me know if you need anything else.",
      recommendDoctor: false,
      urgent: false
    };
  }

  // Scan history to find active condition
  const activeConditionId = detectActiveCondition([...conversationHistory, { content: text }]);

  // Diet / Food advice follow-up check
  const dietKeywords = ['eat', 'food', 'diet', 'avoid', 'drink', 'खाना', 'परहेज', 'दूध', 'सूप', 'क्या खाएं', 'क्या खाऊं'];
  const isDietQuery = dietKeywords.some(k => lowerText.includes(k));
  if (isDietQuery && activeConditionId) {
    if (activeConditionId === 'cold') {
      return {
        reply: isHindi
          ? 'सर्दी-जुकाम में आपको हल्का और गर्म भोजन लेना चाहिए, जैसे गर्म सूप, पतली खिचड़ी, दलिया और हर्बल चाय। ठंडी चीजें, आइसक्रीम, कोल्ड ड्रिंक और ठंडे पानी से पूरी तरह बचें।'
          : 'For a cold and cough, you should eat warm, light foods like vegetable soup, porridge (daliya), and herbal tea. Keep hydrated and completely avoid cold drinks, dairy, and ice cream.',
        recommendDoctor: false,
        urgent: false
      };
    }
    if (activeConditionId === 'fever') {
      return {
        reply: isHindi
          ? 'बुखार के दौरान शरीर को ऊर्जा की आवश्यकता होती है। आप दलिया, खिचड़ी, उबले हुए सेब, नारियल पानी और सूप लें। मसालेदार, तैलीय और भारी भोजन से पूरी तरह बचें।'
          : 'During a fever, keep your diet light but nutritious. Have porridge, khichdi, boiled apples, vegetable soups, and coconut water. Avoid spicy, oily, and heavy foods.',
        recommendDoctor: false,
        urgent: false
      };
    }
    if (activeConditionId === 'acidity') {
      return {
        reply: isHindi
          ? 'एसिडिटी में आपको हल्का और कम मसालेदार भोजन करना चाहिए। नारियल पानी, ठंडा दूध (बिना चीनी), केला और दलिया बहुत फायदेमंद हैं। चाय, कॉफी, मिर्च-मसाले और खट्टी चीजों से दूर रहें।'
          : 'For acidity, eat small, frequent meals. Bananas, cold milk (unsweetened), coconut water, and oats are highly beneficial. Avoid tea, coffee, spicy foods, carbonated drinks, and citrus fruits.',
        recommendDoctor: false,
        urgent: false
      };
    }
    if (activeConditionId === 'diarrhea') {
      return {
        reply: isHindi
          ? 'दस्त के दौरान शरीर में पानी की कमी न होने दें। ओआरएस (ORS) घोल, छाछ, नारियल पानी, पका हुआ केला, और दही-चावल लें। दूध, घी, मसालेदार भोजन और तेल से बचें।'
          : 'For diarrhea, focus on hydration. Sip ORS, buttermilk, and coconut water. Eat bananas, plain rice with yogurt (curd), applesauce, and toast. Avoid milk, butter, and heavy foods.',
        recommendDoctor: false,
        urgent: false
      };
    }
  }

  // Symptom matching (Default workflow)
  const matched = MAPPED_PRESCRIPTIONS.find(item => {
    return item.keywords.some(keyword => lowerText.includes(keyword));
  });

  if (matched) {
    try {
      const aiDoctor = await User.findOne({ email: 'ai.assistant@telemed.com' });
      if (aiDoctor && userId) {
        // Create the Prescription
        const prescription = new Prescription({
          patient: userId,
          doctor: aiDoctor._id,
          medications: matched.medications,
          diagnosis: matched.diagnosis,
          notes: isHindi ? matched.notesHi : matched.notesEn,
          status: 'active'
        });
        await prescription.save();

        await MedicalHistory.create({
          patient: userId,
          entryType: 'prescription',
          prescription: prescription._id,
          title: 'AI Assistant Prescription',
          summary: matched.diagnosis,
          occurredAt: new Date(),
          createdBy: aiDoctor._id
        }).catch(() => null);

        const replyText = isHindi
          ? `आपके बताए गए लक्षणों के आधार पर, मैंने आपके लिए एक ई-प्रिस्क्रिप्शन तैयार कर दिया है: "${matched.diagnosis}"।\n\n` +
            `दवाएं:\n` +
            matched.medications.map(m => `- ${m.name} (${m.dosage}, ${m.frequency}) - ${m.duration} के लिए। निर्देश: ${m.instructions}`).join('\n') + '\n\n' +
            `सलाह: ${matched.notesHi}\n\n` +
            `आप इस पर्चे को अपने डैशबोर्ड के "My Prescriptions" सेक्शन में देख सकते हैं और डाउनलोड कर सकते हैं। यदि आपके लक्षण 24-48 घंटों में ठीक नहीं होते हैं, तो कृपया डॉक्टर से संपर्क करें।`
          : `Based on the symptoms you described, I have generated an e-prescription for you: "${matched.diagnosis}".\n\n` +
            `Medications:\n` +
            matched.medications.map(m => `- ${m.name} (${m.dosage}, ${m.frequency}) - for ${m.duration}. Instructions: ${m.instructions}`).join('\n') + '\n\n' +
            `Advice: ${matched.notesEn}\n\n` +
            `You can view and download this prescription in your dashboard under "My Prescriptions". If symptoms persist for more than 24-48 hours, please schedule an appointment with a doctor.`;

        return {
          reply: replyText,
          recommendDoctor: true,
          urgent: false
        };
      }
    } catch (dbError) {
      console.error('Error creating AI prescription:', dbError);
    }
  }

  // Default Guidance response if symptoms are not recognized or no prescription can be generated
  return {
    reply: isHindi
      ? 'आपके लक्षणों को समझने में मुझे कठिनाई हो रही है। कृपया और स्पष्ट बताएं (जैसे: मुझे बुखार है, सिरदर्द है, या एसिडिटी है) ताकि मैं दवा लिख सकूँ। यदि लक्षण गंभीर हैं, तो कृपया किसी डॉक्टर से अपॉइंटमेंट लें।'
      : 'I was unable to match your symptoms to a standard prescription. Please describe them more clearly (e.g., "I have a fever and headache" or "I have acidity"). If your symptoms are severe, please book an appointment with a doctor.',
    recommendDoctor: true,
    urgent: false
  };
}

module.exports = {
  buildPreliminaryGuidance
};
