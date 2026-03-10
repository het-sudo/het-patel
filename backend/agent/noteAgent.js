const Note = require("../models/note");

// Enhanced AI Agent with user-specific filtering and better NLP
const processUserMessage = async (userMessage, userId) => {
  try {
    const message = userMessage.toLowerCase();
    
    // Get current user's notes for context
    const notes = await Note.find({ user: userId }).sort({ createdAt: -1 }).lean();
    
    // Extract date patterns for smart queries
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);
    
    // Helper functions
    const extractDate = (msg) => {
      if (msg.includes("today")) return { $gte: today };
      if (msg.includes("yesterday")) return { $gte: yesterday, $lt: today };
      if (msg.includes("this week")) return { $gte: weekAgo };
      if (msg.includes("last week")) {
        const lastWeekStart = new Date(weekAgo);
        lastWeekStart.setDate(lastWeekStart.getDate() - 7);
        return { $gte: lastWeekStart, $lt: weekAgo };
      }
      return null;
    };
    
    const extractSearchQuery = (msg, keywords) => {
      let query = msg;
      keywords.forEach(kw => {
        query = query.replace(new RegExp(kw, 'gi'), '');
      });
      return query.replace(/[^a-zA-Z0-9\s]/g, '').trim();
    };
    
    // ============================================
    // CREATE - keywords: create, add, new note, make a note
    // ============================================
    if (message.match(/(?:create|add|make|save|write)\s*(?:a\s*)?(?:new\s*)?note/i)) {
      
      // Try to extract title and details from message
      let title = "Untitled Note";
      let details = "";
      
      // Pattern: "Create a note about X" or "Create a note titled X"
      const titleMatch = userMessage.match(/(?:about|titled?|named?|called)\s+["']?([^"']+)["']?/i);
      const explicitTitle = userMessage.match(/(?:title[:\s]+)["']?([^"']+)["']?/i);
      
      if (explicitTitle) {
        title = explicitTitle[1].trim();
      } else if (titleMatch) {
        title = titleMatch[1].trim();
      }
      
      // Extract details after the title/keyword
      let remainingText = userMessage
        .replace(/(?:create|add|make|save|write)\s*(?:a\s*)?(?:new\s*)?note/i, "")
        .replace(/(?:about|titled?|named?|called)[:\s]+["']?[^"']+["']?/gi, "")
        .trim();
      
      if (remainingText.length > 3) {
        details = remainingText;
      } else {
        details = title;
      }
      
      // Limit title length
      if (title.length > 100) {
        title = title.substring(0, 100);
      }
      
      const newNote = new Note({ title, details, user: userId });
      await newNote.save();
      
      return { 
        success: true, 
        message: `✅ Created note: "${title}"`,
        note: newNote,
        action: "created"
      };
    }
    
    // ============================================
    // UPDATE - keywords: update, edit, modify, change
    // ============================================
    if (message.match(/(?:update|edit|modify|change)\s*(?:my\s*)?(?:note\s*)?/i)) {
      const updateMatch = userMessage.match(/(?:update|edit|modify|change)\s*(?:note\s*)?(?:about|to|titled?)?\s*["']?([^"']+)["']?\s*(?:with|to|:\s*)?(.+)/i);
      
      if (updateMatch && notes.length > 0) {
        const searchTerm = updateMatch[1].toLowerCase();
        const newContent = updateMatch[2].trim();
        
        const noteToUpdate = notes.find(n => 
          n.title.toLowerCase().includes(searchTerm) ||
          searchTerm.includes(n.title.toLowerCase())
        );
        
        if (noteToUpdate) {
          // Check if updating title or details
          if (newContent.includes('title:')) {
            const newTitle = newContent.replace(/title:/i, '').trim();
            await Note.findByIdAndUpdate(noteToUpdate._id, { title: newTitle });
            return { success: true, message: `✅ Updated note title to: "${newTitle}"` };
          } else {
            await Note.findByIdAndUpdate(noteToUpdate._id, { details: newContent });
            return { success: true, message: `✅ Updated note: "${noteToUpdate.title}"` };
          }
        }
        return { success: false, message: `Couldn't find the note to update. Try "show my notes" first.` };
      }
      return { success: false, message: `To update a note, say "Update my note about [topic] with [new content]".` };
    }
    
    // ============================================
    // READ - keywords: show, list, get, read, view all, my notes
    // ============================================
    if (message.match(/(?:show|list|get|view|display|all)\s*(?:my\s*)?(?:notes?|all)/i) || message === "read") {
      
      // Check for date filter
      const dateFilter = extractDate(message);
      let filteredNotes = notes;
      
      if (dateFilter) {
        filteredNotes = notes.filter(n => new Date(n.createdAt) >= dateFilter.$gte);
      }
      
      if (filteredNotes.length === 0) {
        return { 
          success: true, 
          message: dateFilter ? "No notes found for that time period." : "You don't have any notes yet. Create one!",
          notes: [] 
        };
      }
      
      const timeMsg = dateFilter ? ` from ${message.match(/(today|yesterday|this week|last week)/i)?.[1] || 'that period'}` : "";
      return { 
        success: true, 
        message: `📋 You have ${filteredNotes.length} note${filteredNotes.length !== 1 ? 's' : ''}${timeMsg}:`,
        notes: filteredNotes 
      };
    }
    
    // ============================================
    // DELETE - keywords: delete, remove, erase
    // ============================================
    if (message.match(/(?:delete|remove|erase)\s*(?:my\s*)?(?:note\s*)?/i)) {
      
      // Extract specific note to delete
      const deleteMatch = userMessage.match(/(?:delete|remove|erase)\s*(?:my\s*)?(?:note\s*)?(?:about|called|titled?)?\s*["']?([^"']+)["']?/i);
      
      if (deleteMatch) {
        const searchTerm = deleteMatch[1].toLowerCase();
        const noteToDelete = notes.find(n => 
          n.title.toLowerCase().includes(searchTerm) ||
          searchTerm.includes(n.title.toLowerCase())
        );
        
        if (noteToDelete) {
          await Note.findByIdAndDelete(noteToDelete._id);
          return { success: true, message: `🗑️ Deleted note: "${noteToDelete.title}"` };
        }
        return { success: false, message: `Couldn't find a note matching "${deleteMatch[1]}".` };
      }
      
      // If no specific note, delete the oldest
      if (notes.length > 0) {
        const oldestNote = notes[notes.length - 1];
        await Note.findByIdAndDelete(oldestNote._id);
        return { success: true, message: `🗑️ Deleted your oldest note: "${oldestNote.title}"` };
      }
      
      return { success: false, message: "No notes found to delete." };
    }
    
    // ============================================
    // SEARCH - keywords: find, search, look for
    // ============================================
    if (message.match(/(?:find|search|look for|look up)\s*(?:me\s*)?/i)) {
      
      const query = extractSearchQuery(message, ['find', 'search', 'look for', 'look up', 'me']);
      
      if (!query || query.length < 2) {
        return { success: false, message: "Please provide a search term. Like: 'Find notes about meeting'" };
      }
      
      const searchResults = await Note.find({
        user: userId,
        $or: [
          { title: { $regex: query, $options: "i" } },
          { details: { $regex: query, $options: "i" } }
        ]
      }).sort({ createdAt: -1 });
      
      if (searchResults.length === 0) {
        return { success: true, message: `No notes found matching "${query}".`, notes: [] };
      }
      
      return { 
        success: true, 
        message: `🔍 Found ${searchResults.length} note${searchResults.length !== 1 ? 's' : ''} matching "${query}":`,
        notes: searchResults 
      };
    }
    
    // ============================================
    // SUMMARIZE - keywords: summarize, summary, overview, quick review
    // ============================================
    if (message.match(/(?:summarize|summary|overview|quick review)/i)) {
      
      if (notes.length === 0) {
        return { success: true, message: "You don't have any notes to summarize yet!", notes: [] };
      }
      
      // Group by recency
      const recentNotes = notes.slice(0, 5);
      const totalWords = notes.reduce((acc, n) => acc + (n.details || '').split(/\s+/).length, 0);
      
      const summary = `📊 **Summary of ${notes.length} notes:**\n\n` +
        `• Most recent: "${recentNotes[0]?.title}"\n` +
        `• Total words: ${totalWords}\n` +
        `• Notes from last 7 days: ${notes.filter(n => new Date(n.createdAt) >= weekAgo).length}\n\n` +
        `**Recent Notes:**\n${recentNotes.map(n => `• ${n.title}`).join('\n')}`;
      
      return { 
        success: true, 
        message: summary,
        notes: recentNotes
      };
    }
    
    // ============================================
    // COUNT - keywords: how many, count
    // ============================================
    if (message.match(/(?:how many|count|number of)/i)) {
      
      // Check for date filter
      const dateFilter = extractDate(message);
      let count = notes.length;
      
      if (dateFilter) {
        count = notes.filter(n => new Date(n.createdAt) >= dateFilter.$gte).length;
      }
      
      const timePeriod = message.includes("today") ? "today" : 
                        message.includes("yesterday") ? "yesterday" :
                        message.includes("week") ? "this week" : "";
      
      return { 
        success: true, 
        message: `📈 You have ${count} note${count !== 1 ? 's' : ''}${timePeriod ? ' ' + timePeriod : ''}.` 
      };
    }
    
    // ============================================
    // SMART SUGGESTIONS - analyze note patterns
    // ============================================
    if (message.match(/(?:suggest|recommend|what should|what can|i should)/i)) {
      
      if (notes.length === 0) {
        return { 
          success: true, 
          message: "💡 Suggestions:\n• Create your first note about your goals for today\n• Add a note about something you learned\n• Write down ideas for your next project"
        };
      }
      
      // Analyze recent notes
      const recentTitles = notes.slice(0, 3).map(n => n.title);
      
      let suggestion = "💡 Suggestions:\n";
      
      if (notes.length < 3) {
        suggestion += "• Try creating more notes to track your ideas\n";
      }
      
      suggestion += `• Your recent notes: ${recentTitles.join(', ')}\n`;
      suggestion += "• Try 'find [keyword]' to search your notes\n";
      suggestion += "• Try 'summarize my notes' for an overview";
      
      return { success: true, message: suggestion };
    }
    
    // ============================================
    // HELP - show available commands
    // ============================================
    if (message.includes("help") || message === "what can you do") {
      return { 
        success: true, 
        isChat: true,
        message: `🤖 **AI Note Assistant Commands:**\n\n` +
          `**Creating Notes:**\n` +
          `• "Create a note about [topic]" - Add new note\n` +
          `• "Create a note titled [title] with [content]"\n\n` +
          `**Reading Notes:**\n` +
          `• "Show my notes" or "List notes" - View all\n` +
          `• "Show notes from today/yesterday/this week"\n\n` +
          `**Searching:**\n` +
          `• "Find notes about [keyword]"\n` +
          `• "Search for [topic]"\n\n` +
          `**Other Commands:**\n` +
          `• "Summarize my notes" - Get overview\n` +
          `• "How many notes do I have?" - Count\n` +
          `• "Update note about [topic] with [new content]"\n` +
          `• "Delete note about [topic]"\n` +
          `• "Suggest something" - Get recommendations`
      };
    }
    
    // ============================================
    // Default - intelligent fallback
    // ============================================
    if (message.length > 0) {
      // Try to find related notes
      const relatedNotes = await Note.find({
        user: userId,
        $or: [
          { title: { $regex: message.split(' ').slice(0, 3).join('|'), $options: "i" } },
          { details: { $regex: message.split(' ').slice(0, 3).join('|'), $options: "i" } }
        ]
      }).limit(3);
      
      if (relatedNotes.length > 0) {
        return { 
          success: true, 
          isChat: true,
          message: `I understood: "${userMessage}"\n\nMaybe you're looking for these notes?`,
          notes: relatedNotes
        };
      }
      
      if (notes.length === 0) {
        return { 
          success: true, 
          isChat: true,
          message: `I understood: "${userMessage}"\n\n👋 You don't have any notes yet! Try "Create a note about your thoughts" to get started.`
        };
      }
      
      return { 
        success: true, 
        isChat: true,
        message: `I understood: "${userMessage}"\n\n💡 You have ${notes.length} note${notes.length !== 1 ? 's' : ''}. Try:\n` +
          `• "show my notes" - View all\n` +
          `• "find [keyword]" - Search\n` +
          `• "create a note about [topic]"\n` +
          `• "help" - See all commands`
      };
    }
    
    return { success: false, message: "I didn't understand that. Type 'help' to see what I can do!" };
    
  } catch (error) {
    console.error("Agent error:", error.message);
    return { 
      success: false, 
      message: "😕 Sorry, I encountered an error: " + error.message
    };
  }
};

module.exports = { processUserMessage };

