import { sendMistralChatMessage, Message } from './mistral';

export interface Question {
  question: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
}

export async function generateQuickTest(
  topic: string,
  questionCount: number,
  difficulty: 'easy' | 'medium' | 'hard'
): Promise<Question[]> {
  // Validate inputs
  if (questionCount < 1 || questionCount > 20) {
    questionCount = Math.max(1, Math.min(20, questionCount));
  }
  
  console.log('generateQuickTest called with:', { topic, questionCount, difficulty });

  const difficultyDescriptions = {
    easy: 'straightforward and fundamental concepts',
    medium: 'intermediate-level understanding with some complexity',
    hard: 'advanced topics requiring deep understanding and critical thinking'
  };

  const prompt = `Generate exactly ${questionCount} multiple-choice questions about "${topic}" at a ${difficulty} difficulty level (${difficultyDescriptions[difficulty]}).

Strict Requirements:
1. Generate EXACTLY ${questionCount} questions - no more, no less
2. Each question must have exactly 4 options (A, B, C, D)
3. Only ONE option should be correct (indicate with correctAnswer index 0-3)
4. Include a brief explanation for each correct answer
5. Questions should be challenging but fair for the ${difficulty} level
6. Cover different aspects and subtopics of "${topic}" specifically - do not deviate from this topic
7. Avoid ambiguous or trick questions
8. Make sure options are plausible but one is clearly the best answer
9. Focus on the specific topic "${topic}" and do not generate questions about unrelated subjects
10. Format your response as a valid JSON array with NO additional text

Response format (IMPORTANT: Return ONLY valid JSON, no additional text or markdown):
[
  {
    "question": "Question text here?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctAnswer": 0,
    "explanation": "Brief explanation of why this answer is correct"
  }
]

Example for a topic "Photosynthesis":
[
  {
    "question": "What is the primary purpose of photosynthesis in plants?",
    "options": [
      "To produce oxygen for the atmosphere",
      "To convert light energy into chemical energy",
      "To absorb water from the soil",
      "To release carbon dioxide into the air"
    ],
    "correctAnswer": 1,
    "explanation": "Photosynthesis converts light energy from the sun into chemical energy stored in glucose molecules."
  }
]

Generate ${questionCount} questions now about "${topic}" specifically. Do not generate questions about any other topic:`;

  try {
    const messages = [
      { 
        role: 'system' as const, 
        content: `You are an expert educational AI named Think, that creates high-quality, curriculum-aligned assessment questions. Always follow instructions precisely and respond only with valid JSON. Focus on creating clear, concise questions that test understanding of the specific topic provided by the user. Do not deviate from the requested topic under any circumstances. If the topic is "biology", only generate biology questions. If the topic is "history", only generate history questions. etc.`
      },
      { role: 'user' as const, content: prompt }
    ];
    
    const response = await sendMistralChatMessage(messages, 'fast');
    const aiResponse = response.choices[0]?.message?.content?.trim();
    
    if (!aiResponse) {
      throw new Error('No response from AI');
    }

    // Extract JSON from the response
    let jsonString = aiResponse;
    
    // Try to find JSON array in the response
    const jsonMatch = aiResponse.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      jsonString = jsonMatch[0];
    }

    // Parse the JSON
    let questions = JSON.parse(jsonString);

    // Validate the questions
    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error('Invalid questions format - not an array');
    }

    // Ensure we have exactly the requested number of questions
    if (questions.length > questionCount) {
      questions = questions.slice(0, questionCount);
    } else if (questions.length < questionCount) {
      // If we have fewer questions than requested, generate fallback questions to fill the gap
      const fallbackQuestions = generateFallbackQuestions(topic, questionCount - questions.length, difficulty);
      questions = [...questions, ...fallbackQuestions];
    }

    // Validate each question
    const validatedQuestions: Question[] = questions.map((q, index) => {
      // Validate question structure
      if (!q.question || typeof q.question !== 'string') {
        throw new Error(`Invalid question format at index ${index}: Missing or invalid question text`);
      }
      
      // Validate options
      if (!Array.isArray(q.options) || q.options.length !== 4) {
        throw new Error(`Invalid options format at index ${index}: Must have exactly 4 options`);
      }
      
      // Validate each option is a string
      for (let i = 0; i < q.options.length; i++) {
        if (typeof q.options[i] !== 'string') {
          throw new Error(`Invalid option format at index ${index}, option ${i}: Must be a string`);
        }
      }
      
      // Validate correctAnswer
      if (typeof q.correctAnswer !== 'number' || q.correctAnswer < 0 || q.correctAnswer > 3) {
        throw new Error(`Invalid correctAnswer at index ${index}: Must be a number between 0-3`);
      }
      
      // Validate explanation
      if (q.explanation && typeof q.explanation !== 'string') {
        throw new Error(`Invalid explanation at index ${index}: Must be a string`);
      }

      return {
        question: q.question.trim(),
        options: q.options.map(opt => opt.trim()),
        correctAnswer: Math.floor(q.correctAnswer),
        explanation: q.explanation ? q.explanation.trim() : `This question tests your understanding of ${topic}.`
      };
    });

    // Additional validation to ensure we have the exact count
    if (validatedQuestions.length !== questionCount) {
      throw new Error(`Question count mismatch: Expected ${questionCount}, got ${validatedQuestions.length}`);
    }

    return validatedQuestions;
  } catch (error) {
    console.error('Error generating test:', error);
    
    // Fallback: Generate sample questions if API fails
    return generateFallbackQuestions(topic, questionCount, difficulty);
  }
}

// Fallback function to generate sample questions if API fails
function generateFallbackQuestions(
  topic: string,
  questionCount: number,
  difficulty: string
): Question[] {
  const difficultyMultipliers = {
    easy: 1,
    medium: 1.5,
    hard: 2
  };
  
  const multiplier = difficultyMultipliers[difficulty as keyof typeof difficultyMultipliers] || 1.5;

  // Create topic-specific questions based on the subject
  let sampleQuestions: Question[] = [];
  
  // Generate questions based on the topic
  if (topic.toLowerCase().includes('biology')) {
    sampleQuestions = [
      {
        question: `What is a fundamental process in ${topic}?`,
        options: [
          `Cellular respiration and energy production`,
          `Quantum mechanics principles`,
          `Historical timeline analysis`,
          `Mathematical theorem application`
        ],
        correctAnswer: 0,
        explanation: `Cellular respiration is a core biological process where cells break down glucose to produce energy.`
      },
      {
        question: `Which of the following is a key principle of ${topic}?`,
        options: [
          `Evolution through natural selection`,
          `Supply and demand economics`,
          `Chemical bonding theory`,
          `Literary analysis techniques`
        ],
        correctAnswer: 0,
        explanation: `Natural selection is a fundamental principle in biology that explains how species evolve over time.`
      },
      {
        question: `What is an important application of ${topic} in real-world scenarios?`,
        options: [
          `Developing new medicines and treatments`,
          `Designing computer algorithms`,
          `Creating architectural structures`,
          `Writing historical narratives`
        ],
        correctAnswer: 0,
        explanation: `Biology is crucial for medical research, drug development, and understanding human health.`
      },
      {
        question: `How should one approach learning about ${topic} effectively?`,
        options: [
          `Through observation, experimentation, and connecting concepts`,
          `By memorizing mathematical formulas`,
          `Through abstract philosophical reasoning`,
          `By focusing on historical events`
        ],
        correctAnswer: 0,
        explanation: `Biology is best learned through hands-on experiments, observation, and connecting biological concepts.`
      },
      {
        question: `What makes ${topic} significant in contemporary contexts?`,
        options: [
          `Its applications in medicine, genetics, and environmental science`,
          `Its use in financial modeling`,
          `Its role in artistic expression`,
          `Its importance in legal frameworks`
        ],
        correctAnswer: 0,
        explanation: `Biology is essential for addressing modern challenges like disease treatment, genetic engineering, and environmental conservation.`
      },
      {
        question: `Which factor is most important when studying ${topic}?`,
        options: [
          `Understanding the scientific method and evidence-based reasoning`,
          `Memorizing historical dates`,
          `Mastering complex mathematical proofs`,
          `Analyzing literary themes`
        ],
        correctAnswer: 0,
        explanation: `Biology relies on the scientific method to form hypotheses, conduct experiments, and draw evidence-based conclusions.`
      },
      {
        question: `What is a common misconception about ${topic}?`,
        options: [
          `It's just about memorizing animal names`,
          `It requires advanced calculus`,
          `It's not applicable to human health`,
          `It conflicts with technological advancement`
        ],
        correctAnswer: 0,
        explanation: `Biology is a complex science involving critical thinking, experimentation, and understanding of systems.`
      },
      {
        question: `Which approach is most effective for mastering ${topic}?`,
        options: [
          `Laboratory experiments and real-world applications`,
          `Pure theoretical study without practice`,
          `Focusing only on textbook definitions`,
          `Avoiding mathematical analysis`
        ],
        correctAnswer: 0,
        explanation: `Hands-on laboratory work and applying biological concepts to real situations are key to mastering biology.`
      },
      {
        question: `What role does ${topic} play in innovation?`,
        options: [
          `Developing biotechnology and medical breakthroughs`,
          `Creating new programming languages`,
          `Designing economic policies`,
          `Writing creative literature`
        ],
        correctAnswer: 0,
        explanation: `Biology drives innovations in medicine, agriculture, and biotechnology that improve human life.`
      },
      {
        question: `How does ${topic} connect to other disciplines?`,
        options: [
          `Through biochemistry, biophysics, and medical research`,
          `Through musical composition and performance`,
          `Through geological surveying techniques`,
          `Through political theory development`
        ],
        correctAnswer: 0,
        explanation: `Biology intersects with chemistry, physics, and medicine to create interdisciplinary fields like biochemistry and biophysics.`
      }
    ];
  } else {
    // Generic fallback questions for other topics
    sampleQuestions = [
      {
        question: `What is a fundamental concept in ${topic}?`,
        options: [
          `The basic principle of ${topic}`,
          `An advanced theory in ${topic}`,
          `A practical application of ${topic}`,
          `A historical development in ${topic}`
        ],
        correctAnswer: 0,
        explanation: `Understanding the basic principles is essential for mastering any subject like ${topic}.`
      },
      {
        question: `Which of the following best describes a core aspect of ${topic}?`,
        options: [
          `A simple process`,
          `A complex system with multiple components`,
          `An isolated event`,
          `A temporary phenomenon`
        ],
        correctAnswer: 1,
        explanation: `Most topics in ${topic} involve complex systems with interconnected components.`
      },
      {
        question: `What is an important application of ${topic} in real-world scenarios?`,
        options: [
          `Solving practical problems`,
          `Creating theoretical models`,
          `Writing academic papers`,
          `Memorizing definitions`
        ],
        correctAnswer: 0,
        explanation: `The practical application of ${topic} to solve real-world problems demonstrates true understanding.`
      },
      {
        question: `How should one approach learning about ${topic} effectively?`,
        options: [
          `Start with foundational concepts`,
          `Jump to advanced topics immediately`,
          `Focus only on memorization`,
          `Avoid practical examples`
        ],
        correctAnswer: 0,
        explanation: `Building a strong foundation in ${topic} is crucial for long-term understanding and application.`
      },
      {
        question: `What makes ${topic} significant in contemporary contexts?`,
        options: [
          `Its practical applications and relevance`,
          `Its historical significance only`,
          `Its complexity for complexity's sake`,
          `Its simplicity and basic nature`
        ],
        correctAnswer: 0,
        explanation: `The practical applications and ongoing relevance make ${topic} important in modern contexts.`
      },
      {
        question: `Which factor is most important when applying ${topic} to solve problems?`,
        options: [
          `Understanding underlying principles`,
          `Memorizing specific formulas`,
          `Using the most complex approach`,
          `Following others' solutions exactly`
        ],
        correctAnswer: 0,
        explanation: `A deep understanding of underlying principles allows for flexible and creative application of ${topic}.`
      },
      {
        question: `What is a common misconception about ${topic}?`,
        options: [
          `It's only relevant in academic settings`,
          `It has practical applications`,
          `It requires critical thinking`,
          `It builds on foundational knowledge`
        ],
        correctAnswer: 0,
        explanation: `${topic} has numerous practical applications beyond academic settings.`
      },
      {
        question: `Which approach is most effective for mastering ${topic}?`,
        options: [
          `Active practice and application`,
          `Passive reading only`,
          `Memorization without understanding`,
          `Avoiding challenging problems`
        ],
        correctAnswer: 0,
        explanation: `Active practice and real-world application are key to mastering ${topic}.`
      },
      {
        question: `What role does ${topic} play in innovation?`,
        options: [
          `Provides foundational knowledge for new developments`,
          `Limits creative thinking`,
          `Is only relevant historically`,
          `Is too complex for practical use`
        ],
        correctAnswer: 0,
        explanation: `${topic} provides the foundational knowledge that enables innovation and new developments.`
      },
      {
        question: `How does ${topic} connect to other disciplines?`,
        options: [
          `Through shared principles and applications`,
          `It exists in isolation`,
          `Only through superficial connections`,
          `By conflicting with other fields`
        ],
        correctAnswer: 0,
        explanation: `${topic} connects to other disciplines through shared principles and interdisciplinary applications.`
      }
    ];
  }

  // Adjust difficulty of explanations
  const adjustedQuestions = sampleQuestions.map((q, index) => {
    // Apply difficulty multiplier to make explanations more complex for higher difficulties
    let explanation = q.explanation;
    if (difficulty === 'medium') {
      explanation += " This requires analyzing the fundamental concepts and their practical implications.";
    } else if (difficulty === 'hard') {
      explanation += " This requires synthesizing advanced concepts and evaluating their broader implications in complex scenarios.";
    }
    
    return {
      ...q,
      explanation,
      question: q.question // Already customized for the topic
    };
  });

  // Return the requested number of questions
  return adjustedQuestions.slice(0, questionCount);
}