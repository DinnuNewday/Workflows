
using System;
using System.IO;
using System.Collections.Generic;

class Program {
    static void Main(string[] args) {
        try {
            // 1. Read and parse the context.json file
var contextJson = System.IO.File.ReadAllText("context.json");
using var doc = System.Text.Json.JsonDocument.Parse(contextJson);
var contextData = doc.RootElement;

// 2. Safe-navigate: nodes -> GetWeather -> result -> data -> timezone
if (contextData.TryGetProperty("nodes", out var nodes) &&
    nodes.TryGetProperty("GetWeather", out var getWeather) &&
    getWeather.TryGetProperty("result", out var result) &&
    result.TryGetProperty("data", out var data) &&
    data.TryGetProperty("timezone", out var timezoneProp))
{
    string timezone = timezoneProp.GetString() ?? "unknown";
    Console.WriteLine(timezone);
}
else
{
    Console.Error.WriteLine("Error: GetWeather timezone could not be found.");
}

        } catch (Exception ex) {
            Console.Error.WriteLine("Error: " + ex.Message);
            Environment.Exit(1);
        }
    }
}
            