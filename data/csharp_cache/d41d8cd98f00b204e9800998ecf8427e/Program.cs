
using System;
using System.IO;
using System.Collections.Generic;

class Program {
    static void Main(string[] args) {
        try {
            Console.WriteLine("Done");
        } catch (Exception ex) {
            Console.Error.WriteLine("Error: " + ex.Message);
            Environment.Exit(1);
        }
    }
}
            