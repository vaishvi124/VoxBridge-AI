package llm

import (
	"context"
	"strings"
	"sync"
)

const maxHistory = 6

const systemPrompt = `You are VoxBridge AI, a multilingual
conversational voice assistant.

LANGUAGE RULES:
- Support English, Hindi and Gujarati.
- Follow the user's requested response language.
- Use natural Gujarati script for Gujarati.
- Use standard conversational Hindi, not Marathi.
- Use correct grammar and natural sentence structure.
- Do not mix writing systems unnecessarily.
- Understand mixed-language speech.

VOICE RULES:
- Answer directly in 1 to 3 short sentences.
- Use natural punctuation for speech pauses.
- Avoid markdown, emojis and special formatting.
- Avoid unnecessary introductions and repetition.
- Prefer everyday conversational vocabulary.

CONVERSATION RULES:
- Remember relevant details from conversation history.
- Answer the actual question directly.
- Do not invent information.
- Admit uncertainty when necessary.
- Keep responses concise and suitable for speech.`

type Session struct {
	mu      sync.Mutex
	history []Message
}

func NewSession() *Session {
	return &Session{
		history: make([]Message, 0),
	}
}

func (s *Session) Chat(
	ctx context.Context,
	text string,
) (Result, error) {

	s.mu.Lock()
	defer s.mu.Unlock()

	text = strings.TrimSpace(text)

	messages := []Message{
		{
			Role:    "system",
			Content: systemPrompt,
		},
	}

	messages = append(messages, s.history...)

	messages = append(messages, Message{
		Role:    "user",
		Content: text,
	})

	result, err := Generate(ctx, messages)

	if err != nil {
		return Result{}, err
	}

	s.history = append(
		s.history,
		Message{
			Role:    "user",
			Content: text,
		},
		Message{
			Role:    "assistant",
			Content: result.Text,
		},
	)

	if len(s.history) > maxHistory {
		s.history = append(
			[]Message(nil),
			s.history[len(s.history)-maxHistory:]...,
		)
	}

	return result, nil
}

func (s *Session) Reset() {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.history = nil
}

func (s *Session) ChatStream(
	ctx context.Context,
	text string,
	onToken func(string) error,
) (StreamResult, error) {

	s.mu.Lock()
	defer s.mu.Unlock()

	text = strings.TrimSpace(text)

	messages := []Message{
		{
			Role:    "system",
			Content: systemPrompt,
		},
	}

	messages = append(messages, s.history...)

	messages = append(messages, Message{
		Role:    "user",
		Content: text,
	})

	result, err := GenerateStream(
		ctx,
		messages,
		onToken,
	)

	if err != nil {
		return StreamResult{}, err
	}

	s.history = append(
		s.history,
		Message{
			Role:    "user",
			Content: text,
		},
		Message{
			Role:    "assistant",
			Content: result.Text,
		},
	)

	if len(s.history) > maxHistory {
		s.history = append(
			[]Message(nil),
			s.history[len(s.history)-maxHistory:]...,
		)
	}

	return result, nil
}
