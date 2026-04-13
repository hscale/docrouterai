package dashscope

import (
	"encoding/json"
	"fmt"
	"strings"
)

// ParseJSON extracts and parses JSON from a Qwen text response.
// Handles responses that wrap JSON in markdown code blocks.
func ParseJSON[T any](raw string) (T, error) {
	var result T
	cleaned := extractJSON(raw)
	if err := json.Unmarshal([]byte(cleaned), &result); err != nil {
		return result, &ParseError{
			Err:         err,
			RawResponse: raw,
		}
	}
	return result, nil
}

// ParseError indicates a JSON parse failure with the raw response for debugging.
type ParseError struct {
	Err         error
	RawResponse string
}

func (e *ParseError) Error() string {
	return fmt.Sprintf("dashscope: parse JSON: %v (raw: %.200s)", e.Err, e.RawResponse)
}

func (e *ParseError) Unwrap() error {
	return e.Err
}

// extractJSON strips markdown code fences and finds the JSON object/array.
func extractJSON(s string) string {
	s = strings.TrimSpace(s)

	// Strip ```json ... ``` wrapper
	if strings.HasPrefix(s, "```") {
		if idx := strings.Index(s[3:], "\n"); idx != -1 {
			s = s[3+idx+1:]
		}
		if idx := strings.LastIndex(s, "```"); idx != -1 {
			s = s[:idx]
		}
		s = strings.TrimSpace(s)
	}

	// Find first { or [
	start := -1
	var end byte
	for i := 0; i < len(s); i++ {
		if s[i] == '{' {
			start = i
			end = '}'
			break
		}
		if s[i] == '[' {
			start = i
			end = ']'
			break
		}
	}
	if start == -1 {
		return s
	}

	// Find matching closing bracket
	depth := 0
	for i := start; i < len(s); i++ {
		if s[i] == s[start] {
			depth++
		} else if s[i] == end {
			depth--
			if depth == 0 {
				return s[start : i+1]
			}
		}
	}

	return s[start:]
}
