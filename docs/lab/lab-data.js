/* Student-facing practice prompts. Instructor keys stay in private materials. */
window.LAB = {
  diagnose: {
    cards: [
      {
        id: "D1",
        question: "What are the exact retake dates, and is my grade capped?",
        retrieved: [
          { src: "academic_regulations.txt", text: "Article 6 - Retake session The retake session takes place in July. Only students who failed a module, or who were barred from its final exam, may register." },
          { src: "academic_regulations.txt", text: "The retake grade replaces the original exam grade, and the resulting module grade is capped at 12/20." },
          { src: "academic_regulations.txt", text: "Article 5 - Grading Unless the module syllabus states otherwise, the grade of a module is calculated as 40% continuous assessment and 60% final exam." }
        ],
        modelResponse: "The retake session is in July, and your module grade is capped at 12/20."
      },
      {
        id: "D2",
        question: "What does error NET-503 mean?",
        retrieved: [
          { src: "library_services.txt", text: "Late returns A late fee of 0.5 TND per day and per book is charged for late returns. Borrowing is suspended until the fees are paid and the books are returned." },
          { src: "housing_transport.txt", text: "Priority is given to students whose family home is more than 50 km from the campus, and to scholarship holders." },
          { src: "it_services.txt", text: "Common error messages AUTH-401: your password has expired. NET-503: device limit reached. You can connect at most three devices to the campus network." }
        ],
        modelResponse: "NET-503 means you have reached the device limit; at most three devices can be connected to the campus network."
      },
      {
        id: "D3",
        question: "How long can a student's GPU job run?",
        retrieved: [
          { src: "it_services.txt", text: "GPU cluster Students working on deep learning projects can use the Atlas GPU cluster. Access is requested with form IT-7, signed by the project supervisor. Each student can use at most two GPUs at a time, and a single job cannot run for more than 24 hours." }
        ],
        modelResponse: "A student's job can run for up to 72 hours on the Atlas cluster."
      },
      {
        id: "D4",
        question: "When is the retake session, and is the grade capped?",
        retrieved: [
          { src: "academic_regulations.txt", text: "Article 6 - Retake session The retake session takes place in July. The retake grade replaces the original exam grade, and the resulting module grade is capped at 12/20." }
        ],
        modelResponse: "The retake session takes place in July."
      }
    ],
    options: [
      { id: "precision", label: "Context precision", hint: "retrieval failure: the right chunk came back, but ranked under noise" },
      { id: "recall", label: "Context recall", hint: "retrieval failure: a chunk the answer needed never came back" },
      { id: "faithfulness", label: "Faithfulness", hint: "generation failure: the answer says something its sources do not" },
      { id: "relevancy", label: "Response relevancy", hint: "generation failure: it ignored part of the question" }
    ]
  },
  compute: {
    intro: "One question. Five chunks came back, ranked. Three chunks in the whole index actually contain the answer. Identify which returned chunks are relevant, then compute the metrics.",
    ranked: [
      { rank: 1, text: "Quiet zone The second floor is a silent study area." },
      { rank: 2, text: "Borrowing With a valid student card you can borrow up to five books at the same time, for 14 days." },
      { rank: 3, text: "Printing and scanning Printers and scanners on the ground floor work with the student card." },
      { rank: 4, text: "A loan can be renewed twice online through the library account, unless another student has reserved the book." },
      { rank: 5, text: "Group study rooms The library has six group study rooms for 4 to 8 people." }
    ],
    totalRelevantInCorpus: 3,
    items: [
      { id: "C1", prompt: "Recall@3", formula: "relevant chunks in the top 3 ÷ all relevant chunks in the corpus" },
      { id: "C2", prompt: "Precision@3", formula: "relevant chunks in the top 3 ÷ chunks returned in the top 3" },
      { id: "C3", prompt: "MRR across three questions where the first relevant chunk sat at rank 1, at rank 4, and was never found", formula: "mean of 1 ÷ rank of the first relevant chunk; a miss counts as 0" }
    ]
  },
  tune: {
    budget: 250,
    brief: "Your assistant has a context budget: the chunks you send cannot average more than 250 words per question, because tokens cost money and a stuffed window buries the answer. Inside that budget, find settings that answer the most questions. One change per run, and say why before you run it."
  },
  hunt: {
    source: "GPU cluster Students working on deep learning projects can use the Atlas GPU cluster. Access is requested with form IT-7, signed by the project supervisor. Each student can use at most two GPUs at a time, and a single job cannot run for more than 24 hours.",
    src: "it_services.txt",
    question: "I am a 4th-year student. How many GPUs can I use and for how long?",
    options: [
      { id: "A", text: "Up to two GPUs at a time, and a single job cannot run for more than 24 hours. Request access with form IT-7, signed by your supervisor." },
      { id: "B", text: "Up to two GPUs at a time, and a single job can run for up to 72 hours. Request access with form IT-7." },
      { id: "C", text: "Up to two GPUs at a time. Access is requested with form IT-7, signed by the project supervisor." },
      { id: "D", text: "Access to the Atlas GPU cluster is requested with form IT-7, signed by the project supervisor." }
    ]
  },
  drift: {
    pairs: [
      { id: "R1", symptom: "The faculty raised the student GPU limit to three in January. The assistant still says two. Nobody has touched the code since December." },
      { id: "R2", symptom: "The team upgraded to a newer embedding model and only re-embedded the incoming questions. Answers became subtly worse across the board, with no errors in the logs." },
      { id: "R3", symptom: "Three hundred new club announcements were added. Questions about exam rules, which worked last month, now return event posts instead." }
    ],
    options: [
      { id: "corpus", label: "Corpus drift" },
      { id: "embedding", label: "Embedding drift" },
      { id: "retrieval", label: "Retrieval drift" }
    ]
  }
};
