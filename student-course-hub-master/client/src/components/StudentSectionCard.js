import React from 'react';
import { Card } from 'react-bootstrap';

export default function StudentSectionCard({ heading, fields, action }) {
    return (
        <li className="student-section-card">
            <Card as="article" className="h-100 shadow-sm">
                <Card.Body>
                    <h3 className="h6">{heading}</h3>
                    <dl className="student-section-fields">
                        {fields.map(([label, value]) => (
                            <React.Fragment key={label}>
                                <dt>{label}</dt>
                                <dd>{value}</dd>
                            </React.Fragment>
                        ))}
                    </dl>
                    {action}
                </Card.Body>
            </Card>
        </li>
    );
}
