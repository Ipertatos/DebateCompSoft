# Database Schema Diagram

```mermaid
erDiagram
    competitions {
        TEXT id PK
        TEXT name
        TEXT date
        TEXT status
        TEXT level
        TEXT type
    }

    schools {
        TEXT id PK
        TEXT name
        TEXT competitionId
    }

    classes {
        TEXT id PK
        TEXT name
        TEXT competitionId
    }

    teams {
        TEXT id PK
        TEXT name
        TEXT type
        TEXT category
        TEXT schoolId FK
        TEXT competitionId
    }

    students {
        TEXT id PK
        TEXT name
        TEXT teamId FK
        TEXT competitionId
    }

    judges {
        TEXT id PK
        TEXT name
        TEXT pin
        TEXT assignedClassId FK
        TEXT schoolId FK
        TEXT competitionId
        INTEGER isChairman
        TEXT exclusions
    }

    rounds {
        TEXT id PK
        TEXT name
        TEXT topic
        TEXT criteria
        TEXT competitionId
        INTEGER completed
    }

    scores {
        SERIAL id PK
        TEXT studentId FK
        TEXT judgeId FK
        TEXT roundId FK
        REAL scoreValue
        TEXT criteriaScores
        TEXT speakerRole
        TEXT timestamp
        TEXT competitionId
        INTEGER isFinal
    }

    matches {
        TEXT id PK
        TEXT roundId FK
        TEXT team1Id FK
        TEXT team2Id FK
        TEXT judgeId FK
        TEXT judgeId2 FK
        TEXT judgeId3 FK
        TEXT judgeId4 FK
        TEXT classId FK
        TEXT competitionId
        TEXT winnerTeamId
        INTEGER isDraw
    }

    messages {
        TEXT id PK
        TEXT text
        TEXT senderId
        TEXT receiverId
        TEXT timestamp
        TEXT competitionId
    }

    competitions ||--o{ schools : "competitionId"
    competitions ||--o{ classes : "competitionId"
    competitions ||--o{ teams : "competitionId"
    competitions ||--o{ students : "competitionId"
    competitions ||--o{ judges : "competitionId"
    competitions ||--o{ rounds : "competitionId"
    competitions ||--o{ scores : "competitionId"
    competitions ||--o{ matches : "competitionId"
    competitions ||--o{ messages : "competitionId"

    schools ||--o{ teams : "schoolId"
    schools ||--o{ judges : "schoolId"

    classes ||--o{ judges : "assignedClassId"
    classes ||--o{ matches : "classId"

    teams ||--o{ students : "teamId"
    teams ||--o{ matches : "team1Id"
    teams ||--o{ matches : "team2Id"

    rounds ||--o{ scores : "roundId"
    rounds ||--o{ matches : "roundId"

    students ||--o{ scores : "studentId"

    judges ||--o{ scores : "judgeId"
    judges ||--o{ matches : "judgeId"
    judges ||--o{ matches : "judgeId2"
    judges ||--o{ matches : "judgeId3"
```

## Table Summary

| Table | Purpose |
|-------|---------|
| **competitions** | Core competition configuration (name, date, status, level, type) |
| **schools** | Schools participating in competitions |
| **classes** | Rooms/classes for debates |
| **teams** | Debate teams (belong to schools) |
| **students** | Individual students on teams |
| **judges** | Judges (can be tied to schools, have class assignments) |
| **rounds** | Debate rounds (topic, criteria per round) |
| **scores** | Individual speaker scores (auto-increment id) |
| **matches** | Debate pairings (two teams, judges, room, round) |
| **messages** | Messaging (sender/receiver IDs — no formal FK constraints) |
