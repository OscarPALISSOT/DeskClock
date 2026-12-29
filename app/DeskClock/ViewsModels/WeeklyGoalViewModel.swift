//
//  WeeklyGoalViewModel.swift
//  DeskClock
//
//  Created by Oscar PALISSOT on 27/12/2026.
//

import Foundation
import Observation

@MainActor
@Observable
final class WeeklyGoalViewModel {
    
    private(set) var isSaving = false
    var error: APIError?
    var hours: Int
    var minutes: Int
    private(set) var initialTotal: Int
    
    init(initialMinutes: Int?) {
        let total = initialMinutes ?? 0
        hours = total / 60
        minutes = total % 60
        initialTotal = total
    }
    
    var totalMinutes: Int { hours * 60 + minutes }
    var goalToSend: Int? { totalMinutes == 0 ? nil : totalMinutes}
    var hasChanges: Bool { initialTotal != totalMinutes }
    
    func save() async -> User? {
        guard !isSaving else {
            DebugLoggerService.shared.log("Weekly goal save ignored — already in progress")
            return nil
        }
        isSaving = true
        defer { isSaving = false }
        
        let goal = goalToSend
        DebugLoggerService.shared.log("Saving weekly goal — \(goal.map { "\($0) min" } ?? "cleared")")
        
        do {
            let user = try await APIClient.shared.updateWeeklyGoal(goal)
            initialTotal = totalMinutes
            DebugLoggerService.shared.log("Weekly goal saved — server returned \(user.weekly_goal.map { "\($0) min" } ?? "no goal")")
            return user
        } catch let apiError as APIError {
            DebugLoggerService.shared.log("Failed to save weekly goal — \(apiError)")
            error = apiError
        } catch {
            DebugLoggerService.shared.log("Weekly goal save failed — \(error)")
            self.error = .networkError(error)
        }
        return nil
    }
}
