//
//  SettingsWeekGoalView.swift
//  DeskClock
//
//  Created by Oscar PALISSOT on 29/12/2026.
//

import SwiftUI

struct SettingsWeeklyGoalView: View {
    @Environment(AuthService.self) private var authService
    @Environment(\.dismiss) private var dismiss
    @State private var viewModel: WeeklyGoalViewModel
    
    init(initialMinutes: Int?) {
        _viewModel = State(initialValue: WeeklyGoalViewModel(initialMinutes: initialMinutes))
    }
    
    var body: some View {
        Form {
            Section {
                HStack(spacing: 0) {
                    Picker("Heures", selection: $viewModel.hours) {
                        ForEach(0...60, id: \.self) { hour in
                            Text("\(hour) h").tag(hour)
                        }
                    }
                    .pickerStyle(.wheel)
                    .frame(maxWidth: .infinity)
                    
                    Picker("Minutes", selection: $viewModel.minutes) {
                        ForEach(Array(stride(from: 0, to: 60, by: 5)), id: \.self) { minute in
                            Text("\(minute) min").tag(minute)
                        }
                    }
                    .pickerStyle(.wheel)
                    .frame(maxWidth: .infinity)
                }
                .compositingGroup()
                .clipped()
            } footer: {
                Text("0 h 00 : aucun objectif.")
            }
        }
        .navigationTitle("Objectif hebdomadaire")
        .navigationBarTitleDisplayMode(.inline)
        .disabled(viewModel.isSaving)
        .toolbar {
            ToolbarItem(placement: .confirmationAction) {
                if viewModel.isSaving {
                    ProgressView()
                } else {
                    Button("Enregistrer") {
                        Task {
                            let user = await viewModel.save()
                            if user != nil {
                                authService.currentUser = user
                                dismiss()
                            }
                        }
                    }
                    .disabled(!viewModel.hasChanges)
                }
            }
        }
        .alert("Erreur", isPresented: .constant(viewModel.error != nil)) {
            Button("OK") { viewModel.error = nil }
        } message: {
            Text(viewModel.error?.localizedDescription ?? "")
        }
    }
}
