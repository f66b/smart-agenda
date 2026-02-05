# Manual Fix Required: chat.tsx

## Issue
Quote character encoding mismatches prevented automated replacement of the `useEffect` hook and `onSend` function.

## Required Changes

### 1. Update useEffect (Line ~127-135)

**Replace:**
```tsx
useEffect(() => {
    setMessages([
        makeCoachMessage('Hi ✨ What goal are you trying to achieve? (Example: "Plan a bridal shower")'),
        makeCoachMessage('I\'ll generate a step-by-step plan and schedule it for you. Free includes 1 saved goal 💗'),
    ]);
}, []);
```

**With:**
```tsx
useEffect(() => {
    loadChatHistory();
}, [loadChatHistory]);
```

### 2. Update onSend (Line ~170-187)

**Add this line** after `appendMessages(outgoing);`:
```tsx
void saveMessage(userGoal, 'user');
```

**Full function should look like:**
```tsx
const onSend = useCallback(
    (outgoing: IMessage[] = []) => {
        if (isBusy) return;

        appendMessages(outgoing);

        const userGoal = outgoing?.[0]?.text ?? '';
        
        // Save user message
        void saveMessage(userGoal, 'user');  // ← ADD THIS LINE
        
        setIsTyping(true);

        setTimeout(() => {
            setIsTyping(false);
            void handleCoachResponse(userGoal);
        }, 700);
    },
    [appendMessages, handleCoachResponse, isBusy, saveMessage]  // ← ADD saveMessage to deps
);
```

## Status
- ✅ `saveMessage` function defined
- ✅ `loadChatHistory` function defined  
- ✅ `appendMessages` saves coach messages
- ⏸️ `useEffect` still uses hardcoded greeting (manual fix needed)
- ⏸️ `onSend` doesn't save user messages yet (manual fix needed)

## Result After Manual Fix
- Chat history will persist across app restarts
- New users see greeting, returning users see history
- All messages (user + coach) saved to Supabase
