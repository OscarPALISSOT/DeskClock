//
//  DashboardView.swift
//  DeskClock
//
//  Created by Oscar PALISSOT on 18/06/2026.
//

import SwiftUI

struct DashboardView: View {
    @Environment(SessionViewModel.self) private var viewModel
    @Environment(LocationService.self) private var locationService
    @Environment(AuthService.self) private var authService
    
    var body: some View {
        NavigationStack {
            List {
                if !OfficeLocationStore.shared.isConfigured {
                    Section {
                        NavigationLink {
                            SettingsOfficeView()
                        } label: {
                            Label("Aucun bureau configuré", systemImage: "exclamationmark.triangle.fill")
                                .foregroundStyle(.orange)
                        }
                    }
                }
                if viewModel.isLoading && viewModel.sessions.isEmpty {
                    Section {
                        ProgressView().frame(maxWidth: .infinity)
                    }
                } else {
                    if let goal = authService.currentUser?.weekly_goal {
                        Section {
                            WeekProgressView(sessions: viewModel.sessions, targetMinutes: goal)
                        } header: {
                            Text("Cette semaine")
                        }
                    }
                    Section {
                        ForEach(viewModel.sessions) { session in
                            SessionRowView(session: session)
                        }
                    } header: {
                        Text("Journal")
                    }
                }
            }
            .navigationTitle("DeskClock")
            .task {
                await viewModel.fetchSessions()
            }
            .refreshable {
                await viewModel.fetchSessions()
            }
            .alert("Erreur", isPresented: .constant(viewModel.error != nil)) {
                Button("OK") { viewModel.error = nil }
            } message: {
                Text(viewModel.error?.localizedDescription ?? "")
            }
            .onAppear {
                locationService.requestWhenInUseAuthorization()
            }
        }
    }
}

#Preview {
    DashboardView()
        .environment(SessionViewModel())
        .environment(LocationService())
        .environment(AuthService())
}
