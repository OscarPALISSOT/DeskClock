//
//  APIClient+Me.swift
//  DeskClock
//
//  Created by Oscar PALISSOT on 17/09/2026.
//

private struct UpdateUserRequest: Encodable {
    /// Weekly goal in minutes. nil clears the goal on the server.
    let weeklyGoal: Int?
    
    enum CodingKeys: String, CodingKey { case weeklyGoal }
    
    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        // Explicit encode (not encodeIfPresent) so that nil is sent as JSON null.
        try container.encode(weeklyGoal, forKey: .weeklyGoal)
    }
    
}

extension APIClient {
    func getMe() async throws -> User {
        try await request("me")
    }
    
    func updateWeeklyGoal(_ minutes: Int?) async throws -> User {
        try await request(
            "me",
            method: "PATCH",
            body: (UpdateUserRequest(weeklyGoal: minutes))
        )
    }
}
