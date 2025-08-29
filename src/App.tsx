import ChimeMeeting from './components/ChimeMeeting'
import TranslationTest from './components/TranslationTest'
import RealtimeTranslation from './components/RealtimeTranslation'
import './App.css'

function App() {
  return (
    <div className="App">
      <ChimeMeeting />
      <RealtimeTranslation 
        meetingId="demo-meeting-123"
        attendeeId="demo-attendee-456"
        joinToken="demo-token-789"
        meeting={{
          ExternalMeetingId: "demo-external-meeting",
          MediaPlacement: {
            AudioHostUrl: "https://demo.chime.aws",
            AudioFallbackUrl: "https://demo.chime.aws",
            SignalingUrl: "wss://demo.chime.aws",
            TurnControlUrl: "https://demo.chime.aws",
          }
        }}
      />
      <TranslationTest />
    </div>
  )
}

export default App
