func approvalPolicyScopeMatches(
    selectedProjectId: String?,
    storedSelectedThreadId: String?,
    controllerSelectedThreadId: String?,
    requestedProjectId: String,
    requestedThreadId: String
) -> Bool {
    selectedProjectId == requestedProjectId &&
        storedSelectedThreadId == requestedThreadId &&
        controllerSelectedThreadId == requestedThreadId
}
